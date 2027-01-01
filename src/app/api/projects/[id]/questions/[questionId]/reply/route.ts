import { z } from "zod";
import { answer } from "@/lib/project/engine";
import { forReader } from "@/lib/project/views";
import { changeAsMember, currentUser } from "@/lib/server/database";
import { answerWith, Locale, readBody, readId, words } from "@/lib/server/http";

type Context = { params: Promise<{ id: string; questionId: string }> };
const Body = z.object({ text: words(1000), locale: Locale });

/** The client's words are proof, so they are saved exactly as they were typed. */
export const POST = (request: Request, { params }: Context) => answerWith(async () => {
  const user = await currentUser();
  const { id, questionId } = await params;
  const { text, locale } = await readBody(request, Body);
  return { project: forReader(await changeAsMember(readId(id), user, (p) => answer(p, user, questionId, text, locale)), user) };
});
