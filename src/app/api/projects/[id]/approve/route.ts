import { z } from "zod";
import { approve } from "@/lib/project/engine";
import { forReader } from "@/lib/project/views";
import { changeAsMember, currentUser } from "@/lib/server/database";
import { answerWith, ApiError, readBody, readId } from "@/lib/server/http";

type Context = { params: Promise<{ id: string }> };
const Body = z.object({ version: z.int().positive() });

export const POST = (request: Request, { params }: Context) => answerWith(async () => {
  const user = await currentUser();
  const { version } = await readBody(request, Body);
  const project = await changeAsMember(readId((await params).id), user, (p) => {
    if (!p.developer) throw new ApiError("NOT_READY");
    return approve(p, user, version);
  });
  return { project: forReader(project, user) };
});
