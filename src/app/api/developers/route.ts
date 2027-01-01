import { currentUser, listDevelopers } from "@/lib/server/database";
import { answerWith, ApiError } from "@/lib/server/http";

/** Names a client can choose from. Never emails. */
export const GET = () => answerWith(async () => {
  if ((await currentUser()).role !== "client") throw new ApiError("NOT_ALLOWED");
  return { developers: await listDevelopers() };
});
