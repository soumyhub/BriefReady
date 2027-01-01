import "server-only";

/** The only file that talks to an AI. Each job (find.ts, translate.ts) says what it wants and checks the reply itself. */
const URL = "https://api.groq.com/openai/v1/chat/completions";
/** Groq counts limits for each model, so the second one takes over when the first is full. */
const MODELS = ["openai/gpt-oss-120b", "openai/gpt-oss-20b"];
const TIMEOUT_MS = 25_000;

export const LANGUAGE = { en: "English", hi: "Hindi in Devanagari script", hinglish: "Hinglish, which is Hindi in Latin letters" } as const;

export class AiUnavailable extends Error {}
export class AiBusy extends Error {}

/** `read` returns null when a reply is not usable. Then the next model gets a turn. */
export async function askAi<T>(job: { instructions: string; text: string; name: string; schema: object; read: (reply: string | undefined) => T | null }): Promise<T> {
  const key = process.env.AI_API_KEY;
  if (!key) throw new AiUnavailable("AI_API_KEY is not set");
  const signal = AbortSignal.timeout(TIMEOUT_MS);

  const ask = (model: string) => fetch(URL, {
    method: "POST",
    signal,
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      messages: [{ role: "system", content: job.instructions }, { role: "user", content: job.text }],
      response_format: { type: "json_schema", json_schema: { name: job.name, strict: true, schema: job.schema } },
      reasoning_effort: "low",
      include_reasoning: false,
      temperature: 0,
      max_completion_tokens: 3000,
    }),
  });

  // A full model or an unusable reply moves on to the next model
  let busy = false;
  for (const model of MODELS) {
    let response: Response;
    let body: { choices?: { message?: { content?: string } }[]; error?: { code?: string; failed_generation?: string } };
    try {
      response = await ask(model);
      body = await response.json();
    } catch (cause) {
      throw new AiUnavailable("The AI did not respond", { cause });
    }
    busy = response.status === 429;
    if (busy) continue;
    if (!response.ok && body.error?.code !== "json_validate_failed") throw new AiUnavailable(`The AI answered with status ${response.status}`);
    const result = job.read(response.ok ? body.choices?.[0]?.message?.content : body.error?.failed_generation);
    if (result !== null) return result;
  }
  if (busy) throw new AiBusy("Every model is at its limit");
  throw new AiUnavailable("The AI reply had the wrong shape");
}
