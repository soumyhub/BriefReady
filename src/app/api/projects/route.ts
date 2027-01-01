import { z } from "zod";
import { createProject } from "@/lib/project/engine";
import { forReader, summary } from "@/lib/project/views";
import { createRow, currentUser, findPerson, listProjects } from "@/lib/server/database";
import { answerWith, ApiError, Locale, readBody, words } from "@/lib/server/http";
import { reviewText } from "@/lib/server/review";

export const maxDuration = 60;

// The length of the message is checked by the review, which has its own error codes
const Body = z.object({ title: words(80, 0).default(""), text: words(20_000, 0), locale: Locale, developerId: z.uuid().nullable() });

export const GET = () => answerWith(async () => ({ projects: (await listProjects((await currentUser()).id)).map(summary) }));

export const POST = (request: Request) => answerWith(async () => {
  const client = await currentUser();
  if (client.role !== "client") throw new ApiError("NOT_ALLOWED");
  const { title, text, locale, developerId } = await readBody(request, Body);
  const developer = developerId ? await findPerson(developerId) : null;
  if (developerId && developer?.role !== "developer") throw new ApiError("INVALID_INPUT");
  const result = await reviewText(request, text, locale);
  if (!result.points.length) throw new ApiError("NO_DETAILS");
  const project = createProject({ title: title.trim() || "Website project", text, client, developer, result, locale });
  await createRow(project);
  return { project: forReader(project, client) };
}, 201);
