import { z } from "zod";
import { currentUser, readChat, readProject, sayInChat } from "@/lib/server/database";
import { answerWith, ApiError, readBody, readId, words } from "@/lib/server/http";

type Context = { params: Promise<{ id: string }> };
const Body = z.object({ text: words(1000).refine((s) => s.trim()) });

/** The chat of one project, for its two members only. */
async function open({ params }: Context) {
  const user = await currentUser();
  return { user, project: await readProject(readId((await params).id), user) };
}

export const GET = (_: Request, context: Context) => answerWith(async () => ({ messages: await readChat((await open(context)).project.id) }));

/** Chat never changes the brief. Only answers and edits do, because only they are checked. */
export const POST = (request: Request, context: Context) => answerWith(async () => {
  const { user, project } = await open(context);
  if (!project.developer) throw new ApiError("NOT_READY");
  const { text } = await readBody(request, Body);
  if (!(await sayInChat(project.id, user, text.trim()))) throw new ApiError("TOO_MANY_REQUESTS");
  return { messages: await readChat(project.id) };
});
