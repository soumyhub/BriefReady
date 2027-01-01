import { z } from "zod";
import { chooseRole } from "@/lib/server/database";
import { answerWith, readBody, words } from "@/lib/server/http";

const Body = z.object({ role: z.enum(["client", "developer"]), name: words(80).refine((n) => !!n.trim()) });

/** The last step after a first Google login: who is this person? The answer is saved once and cannot change later. */
export const POST = (request: Request) => answerWith(async () => {
  const { role, name } = await readBody(request, Body);
  return { user: await chooseRole(role, name.trim()) };
});
