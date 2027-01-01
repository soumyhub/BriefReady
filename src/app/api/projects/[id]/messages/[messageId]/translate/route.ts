import { z } from "zod";
import { translate } from "@/lib/ai/translate";
import { currentUser, readChat, readProject, saveTranslation } from "@/lib/server/database";
import { answerWith, ApiError, readBody, readId } from "@/lib/server/http";
import { withAi } from "@/lib/server/review";

type Context = { params: Promise<{ id: string; messageId: string }> };
const Body = z.object({ to: z.enum(["en", "hi", "hinglish"]) });
export const maxDuration = 60;

/** Translates one saved message when someone asks. The result is saved, so the second person does not use another AI request. */
export const POST = (request: Request, { params }: Context) => answerWith(async () => {
  const user = await currentUser();
  const { id, messageId } = await params;
  const project = await readProject(readId(id), user);
  const { to } = await readBody(request, Body);
  const messages = await readChat(project.id);
  const message = messages.find((m) => m.id === messageId);
  if (!message) throw new ApiError("NOT_ALLOWED");
  if (message.translations[to]) return { messages };
  const text = await withAi(request, () => translate(message.text, to));
  await saveTranslation(project.id, message.id, to, text);
  return { messages: await readChat(project.id) };
});
