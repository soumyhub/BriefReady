import { forReader } from "@/lib/project/views";
import { currentUser, readProject } from "@/lib/server/database";
import { answerWith, readId } from "@/lib/server/http";

type Context = { params: Promise<{ id: string }> };

export const GET = (_: Request, { params }: Context) => answerWith(async () => {
  const user = await currentUser();
  return { project: forReader(await readProject(readId((await params).id), user), user) };
});
