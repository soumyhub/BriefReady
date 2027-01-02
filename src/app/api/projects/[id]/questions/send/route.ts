import { z } from "zod";
import { sendQuestions } from "@/lib/project/engine";
import { forReader } from "@/lib/project/views";
import { changeAsMember, currentUser } from "@/lib/server/database";
import { answerWith, readBody, readId, words } from "@/lib/server/http";

type Context = { params: Promise<{ id: string }> };
const Body = z.object({ questions: z.array(z.object({ id: z.uuid(), text: words(400) })).min(1).max(50) });

export const POST = (request: Request, { params }: Context) => answerWith(async () => {
  const user = await currentUser();
  const { questions } = await readBody(request, Body);
  return { project: forReader(await changeAsMember(readId((await params).id), user, (p) => sendQuestions(p, user, questions)), user) };
});
