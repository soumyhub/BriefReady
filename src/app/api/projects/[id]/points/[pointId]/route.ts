import { z } from "zod";
import { editPoint } from "@/lib/project/engine";
import { forReader } from "@/lib/project/views";
import { changeAsMember, currentUser } from "@/lib/server/database";
import { answerWith, Locale, readBody, readId, words } from "@/lib/server/http";

type Context = { params: Promise<{ id: string; pointId: string }> };
const Body = z.object({ value: words(1000, 0), locale: Locale });

export const PATCH = (request: Request, { params }: Context) => answerWith(async () => {
  const user = await currentUser();
  const { id, pointId } = await params;
  const { value, locale } = await readBody(request, Body);
  return { project: forReader(await changeAsMember(readId(id), user, (p) => editPoint(p, user, pointId, value, locale)), user) };
});
