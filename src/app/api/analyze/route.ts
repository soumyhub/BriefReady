import { z } from "zod";
import { answerWith, ApiError, Locale } from "@/lib/server/http";
import { reviewText } from "@/lib/server/review";

export const maxDuration = 60;

const Body = z.object({ text: z.string(), locale: Locale });

/** The public check. It needs no account and saves nothing. */
export const POST = (request: Request) => answerWith(async () => {
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) throw new ApiError("EMPTY_TEXT");
  return reviewText(request, body.data.text, body.data.locale);
});
