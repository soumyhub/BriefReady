import { claim } from "@/lib/project/engine";
import { changeOpenPost, currentUser } from "@/lib/server/database";
import { answerWith, readId } from "@/lib/server/http";

type Context = { params: Promise<{ id: string }> };

/** If two developers claim together, one save wins. The other runs the rule again and gets ALREADY_CLAIMED. */
export const POST = (_: Request, { params }: Context) => answerWith(async () => {
  const user = await currentUser();
  return { project: await changeOpenPost(readId((await params).id), (p) => claim(p, user)) };
});
