import { z } from "zod";
import { addQuestion } from "@/lib/project/engine";
import { forReader } from "@/lib/project/views";
import { changeAsMember, currentUser } from "@/lib/server/database";
import { answerWith, readBody, readId, words } from "@/lib/server/http";

type Context = { params: Promise<{ id: string }> };
const filled = (max: number) => words(max).refine((s) => !!s.trim());
/** No choices, or at least two different ones. One choice is not a question. */
const Body = z.object({ text: filled(400), options: z.array(filled(80).transform((s) => s.trim())).max(6).refine((o) => o.length !== 1 && new Set(o.map((x) => x.toLowerCase())).size === o.length) });

/** The developer's own question. It is a draft until it is sent. */
export const POST = (request: Request, { params }: Context) => answerWith(async () => {
  const user = await currentUser();
  const { text, options } = await readBody(request, Body);
  return { project: forReader(await changeAsMember(readId((await params).id), user, (p) => addQuestion(p, user, text, options)), user) };
});
