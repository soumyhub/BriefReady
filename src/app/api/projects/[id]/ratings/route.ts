import { z } from "zod";
import { currentUser, rate, readProject, readRatings } from "@/lib/server/database";
import { answerWith, ApiError, readBody, readId, words } from "@/lib/server/http";

type Context = { params: Promise<{ id: string }> };
const Body = z.object({ stars: z.int().min(1).max(5), note: words(300, 0) });

export const GET = (_: Request, { params }: Context) => answerWith(async () => {
  const user = await currentUser();
  return readRatings((await readProject(readId((await params).id), user)).id, user);
});

/** Each person rates the other once. The database refuses it before both have approved the brief. */
export const POST = (request: Request, { params }: Context) => answerWith(async () => {
  const user = await currentUser();
  const { id } = await readProject(readId((await params).id), user);
  const { stars, note } = await readBody(request, Body);
  if (!(await rate(id, user, stars, note.trim()))) throw new ApiError("NOT_READY");
  return readRatings(id, user);
});
