export type CoachContext = {
  goal: string;
  dailyGoalMinutes: number;
  preferredFocusMinutes: number;
  focusMinutesToday: number;
  totalFocusSessions: number;
  openTaskCount: number;
  completedTaskCount: number;
};

export type CoachRequest = {
  message: string;
  context: CoachContext;
};

export class RequestBodyTooLargeError extends Error {
  constructor() {
    super("That coach request is too large.");
    this.name = "RequestBodyTooLargeError";
  }
}

const contextKeys = [
  "goal",
  "dailyGoalMinutes",
  "preferredFocusMinutes",
  "focusMinutesToday",
  "totalFocusSessions",
  "openTaskCount",
  "completedTaskCount",
] as const;

export async function readBoundedBody(request: Request, maxBytes: number) {
  const contentLength = request.headers.get("content-length");
  if (contentLength && /^\d+$/.test(contentLength) && Number(contentLength) > maxBytes) {
    throw new RequestBodyTooLargeError();
  }

  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => {});
        throw new RequestBodyTooLargeError();
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

function boundedNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(0, Math.min(1440, Math.round(value)))
    : null;
}

export function normalizeCoachRequest(value: unknown): CoachRequest {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("The coach request must be a JSON object.");
  }

  const body = value as Record<string, unknown>;
  const unknownBodyKeys = Object.keys(body).filter((key) => key !== "message" && key !== "context");
  if (unknownBodyKeys.length > 0) {
    throw new Error("The coach request contains unsupported fields.");
  }

  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!message) throw new Error("Add a message before asking the coach.");
  if (message.length > 1200) throw new Error("Keep your message under 1,200 characters.");

  if (!body.context || typeof body.context !== "object" || Array.isArray(body.context)) {
    throw new Error("The coach context must be a JSON object.");
  }
  const rawContext = body.context as Record<string, unknown>;
  const unknownContextKeys = Object.keys(rawContext).filter((key) => !contextKeys.includes(key as typeof contextKeys[number]));
  if (unknownContextKeys.length > 0) {
    throw new Error("The coach context contains unsupported fields.");
  }

  const goal = typeof rawContext.goal === "string" ? rawContext.goal.trim().slice(0, 120) : "";
  const numericFields: Record<string, number> = {};
  for (const key of contextKeys.slice(1)) {
    const normalized = boundedNumber(rawContext[key]);
    if (rawContext[key] !== undefined && normalized === null) {
      throw new Error("The coach context contains an invalid numeric value.");
    }
    numericFields[key] = normalized ?? 0;
  }

  return {
    message,
    context: {
      goal,
      dailyGoalMinutes: numericFields.dailyGoalMinutes,
      preferredFocusMinutes: numericFields.preferredFocusMinutes,
      focusMinutesToday: numericFields.focusMinutesToday,
      totalFocusSessions: numericFields.totalFocusSessions,
      openTaskCount: numericFields.openTaskCount,
      completedTaskCount: numericFields.completedTaskCount,
    },
  };
}

export function providerErrorStatus(status: number) {
  if (status === 429) return 429;
  if (status === 401 || status === 403) return 503;
  if (status === 408 || status === 504) return 504;
  if (status >= 500) return 502;
  if (status >= 400) return 502;
  return null;
}
