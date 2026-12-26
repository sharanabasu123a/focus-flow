type ProviderSuccess = {
  kind: "success";
  reply: string;
  actualTokens: number | null;
};

type ProviderFailure =
  | { kind: "timeout" }
  | { kind: "invalid_response" }
  | { kind: "network_error" }
  | { kind: "provider_error"; status: number; retryAfter: string | null };

export type CoachProviderResult = ProviderSuccess | ProviderFailure;

type CoachProviderOptions = {
  apiKey: string;
  systemPrompt: string;
  userPrompt: string;
  fetcher?: typeof fetch;
  timeoutMs?: number;
};

function actualUsageTokens(value: unknown) {
  if (!value || typeof value !== "object") return null;
  const usage = value as Record<string, unknown>;
  const promptTokens = usage.prompt_tokens;
  const completionTokens = usage.completion_tokens;
  if (
    typeof promptTokens !== "number"
    || typeof completionTokens !== "number"
    || !Number.isSafeInteger(promptTokens)
    || !Number.isSafeInteger(completionTokens)
    || promptTokens < 0
    || completionTokens < 0
  ) return null;
  const total = promptTokens + completionTokens;
  return Number.isSafeInteger(total) ? total : null;
}

export async function requestCoachReply({
  apiKey,
  systemPrompt,
  userPrompt,
  fetcher = fetch,
  timeoutMs = 20_000,
}: CoachProviderOptions): Promise<CoachProviderResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetcher("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      signal: controller.signal,
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "gpt-4.1-mini",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        max_completion_tokens: 240,
      }),
    });

    if (!response.ok) {
      return {
        kind: "provider_error",
        status: response.status,
        retryAfter: response.headers.get("retry-after"),
      };
    }

    let result: unknown;
    try {
      result = await response.json();
    } catch (error) {
      if (controller.signal.aborted || (error instanceof Error && error.name === "AbortError")) {
        return { kind: "timeout" };
      }
      return { kind: "invalid_response" };
    }
    if (!result || typeof result !== "object") return { kind: "invalid_response" };
    const choices = (result as Record<string, unknown>).choices;
    const firstChoice = Array.isArray(choices) ? choices[0] : null;
    const message = firstChoice && typeof firstChoice === "object"
      ? (firstChoice as Record<string, unknown>).message
      : null;
    const reply = message && typeof message === "object"
      ? (message as Record<string, unknown>).content
      : null;
    if (typeof reply !== "string" || !reply.trim()) return { kind: "invalid_response" };

    return {
      kind: "success",
      reply: reply.trim().slice(0, 4000),
      actualTokens: actualUsageTokens((result as Record<string, unknown>).usage),
    };
  } catch (error) {
    if (controller.signal.aborted || (error instanceof Error && error.name === "AbortError")) {
      return { kind: "timeout" };
    }
    return { kind: "network_error" };
  } finally {
    clearTimeout(timeout);
  }
}
