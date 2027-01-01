/** Every error the server can send, with its HTTP status. The screen shows its own translated text for each code. */
export const STATUS = {
  EMPTY_TEXT: 400, TOO_LONG: 400, INVALID_INPUT: 400, NOT_SIGNED_IN: 401, NOT_ALLOWED: 403,
  ALREADY_CLAIMED: 409, VERSION_CHANGED: 409, NOT_READY: 409, CONFLICT: 409, NO_DETAILS: 422,
  FILE_TOO_BIG: 413, WRONG_FILE: 415, TOO_MANY_REQUESTS: 429, FAILED: 500, AI_UNAVAILABLE: 503, NOT_CONNECTED: 503,
} as const;
/** NO_DEVELOPER is only for the form: it never reaches the server. */
export type ErrorCode = keyof typeof STATUS | "NO_DEVELOPER";
export const isCode = (c: unknown): c is ErrorCode => typeof c === "string" && Object.hasOwn(STATUS, c);
