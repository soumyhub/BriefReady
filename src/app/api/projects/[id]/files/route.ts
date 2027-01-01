import { MAX_FILE } from "@/lib/chat";
import { currentUser, readChat, readProject, sendFile } from "@/lib/server/database";
import { fileType } from "@/lib/server/files";
import { answerWith, ApiError, readId, words } from "@/lib/server/http";

type Context = { params: Promise<{ id: string }> };
export const maxDuration = 30;

/** A picture or a sound for the chat, with or without words. It never goes to an AI. */
export const POST = (request: Request, { params }: Context) => answerWith(async () => {
  const user = await currentUser();
  const project = await readProject(readId((await params).id), user);
  if (!project.developer) throw new ApiError("NOT_READY");
  if (Number(request.headers.get("content-length")) > MAX_FILE + 10_000) throw new ApiError("FILE_TOO_BIG");
  const form = await request.formData().catch(() => null);
  const file = form?.get("file"), text = words(1000, 0).safeParse(form?.get("text") ?? "");
  if (!(file instanceof File) || !text.success) throw new ApiError("INVALID_INPUT");
  if (file.size > MAX_FILE) throw new ApiError("FILE_TOO_BIG");
  const bytes = new Uint8Array(await file.arrayBuffer()), type = fileType(bytes);
  if (!type) throw new ApiError("WRONG_FILE");
  const name = file.name.toWellFormed().replace(/[\p{Cc}\p{Cf}]/gu, "").slice(-80) || "file";
  if (!(await sendFile(project.id, user, text.data.trim(), { type, name, size: bytes.length }, bytes))) throw new ApiError("TOO_MANY_REQUESTS");
  return { messages: await readChat(project.id) };
});
