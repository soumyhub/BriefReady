import { currentUser, readChat, readFile, readProject } from "@/lib/server/database";
import { partOf } from "@/lib/server/files";
import { answerWith, ApiError, readId } from "@/lib/server/http";

type Context = { params: Promise<{ id: string; messageId: string }> };

/** Files have no public address. Each request checks that the person is a member. */
export async function GET(request: Request, { params }: Context) {
  let found: { bytes: Uint8Array<ArrayBuffer>; type: string } | undefined;
  const problem = await answerWith(async () => {
    const { id, messageId } = await params;
    const project = await readProject(readId(id), await currentUser());
    const file = (await readChat(project.id)).find((m) => m.id === messageId)?.file;
    if (!file) throw new ApiError("NOT_ALLOWED");
    found = { bytes: await readFile(project.id, messageId), type: file.type };
    return {};
  });
  if (!found) return problem;
  const { bytes, type } = found, part = partOf(request.headers.get("range"), bytes.length);
  return new Response(part ? bytes.subarray(part[0], part[1] + 1) : bytes, {
    status: part ? 206 : 200,
    headers: {
      "Content-Type": type, "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=3600", "Content-Security-Policy": "sandbox; default-src 'none'",
      ...(part && { "Content-Range": `bytes ${part[0]}-${part[1]}/${bytes.length}` }),
    },
  });
}
