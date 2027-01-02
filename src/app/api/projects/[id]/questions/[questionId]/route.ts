import { z } from "zod";
import { removeQuestion } from "@/lib/project/engine";
import { forReader } from "@/lib/project/views";
import { changeAsMember, currentUser } from "@/lib/server/database";
import { answerWith, readBody, readId } from "@/lib/server/http";

type Context = { params: Promise<{ id: string; questionId: string }> };
const Body = z.object({ removed: z.boolean() });

/** Removes an unanswered question, or brings it back. */
export const PATCH = (request: Request, { params }: Context) => answerWith(async () => {
  const user = await currentUser();
  const { id, questionId } = await params;
  const { removed } = await readBody(request, Body);
  return { project: forReader(await changeAsMember(readId(id), user, (p) => removeQuestion(p, user, questionId, removed)), user) };
});
