import { openPost } from "@/lib/project/views";
import { currentUser, listOpenPosts } from "@/lib/server/database";
import { answerWith } from "@/lib/server/http";

export const GET = () => answerWith(async () => ({ posts: (await listOpenPosts((await currentUser()).id)).map(openPost) }));
