import { afterEach, describe, expect, it, vi } from "vitest";
import { requestCoachReply } from "./provider";

const requestOptions = {
  apiKey: "test-key",
  systemPrompt: "Be helpful.",
  userPrompt: "Help me focus.",
  timeoutMs: 20000,
};

afterEach(() => {
  vi.useRealTimers();
});

describe("Flow Coach provider timeout", () => {
  it("times out while waiting for response headers", async () => {
    vi.useFakeTimers();
    const fetcher = vi.fn((_url, options) => new Promise((_resolve, reject) => {
      options.signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), { once: true });
    }));

    const result = requestCoachReply({ ...requestOptions, fetcher });
    await vi.advanceTimersByTimeAsync(requestOptions.timeoutMs);

    await expect(result).resolves.toEqual({ kind: "timeout" });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("keeps the timeout active while reading the response body", async () => {
    vi.useFakeTimers();
    let responseSignal;
    const fetcher = vi.fn((_url, options) => {
      responseSignal = options.signal;
      return Promise.resolve({
        ok: true,
        headers: new Headers(),
        json: () => new Promise((_resolve, reject) => {
          options.signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), { once: true });
        }),
      });
    });

    const result = requestCoachReply({ ...requestOptions, fetcher });
    await vi.advanceTimersByTimeAsync(requestOptions.timeoutMs);

    await expect(result).resolves.toEqual({ kind: "timeout" });
    expect(responseSignal.aborted).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("clears the timeout after a successful response body is parsed", async () => {
    vi.useFakeTimers();
    let responseSignal;
    const fetcher = vi.fn((_url, options) => {
      responseSignal = options.signal;
      return Promise.resolve({
        ok: true,
        headers: new Headers(),
        json: async () => ({
          choices: [{ message: { content: "  You can start with one small task.  " } }],
          usage: { prompt_tokens: 31, completion_tokens: 12 },
        }),
      });
    });

    await expect(requestCoachReply({ ...requestOptions, fetcher })).resolves.toEqual({
      kind: "success",
      reply: "You can start with one small task.",
      actualTokens: 43,
    });
    expect(responseSignal.aborted).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
    await vi.advanceTimersByTimeAsync(requestOptions.timeoutMs);
    expect(responseSignal.aborted).toBe(false);
  });
});

describe("Flow Coach provider responses", () => {
  it("reports a normal fetch rejection as a network error", async () => {
    const fetcher = vi.fn().mockRejectedValue(new Error("network unavailable"));

    await expect(requestCoachReply({ ...requestOptions, fetcher })).resolves.toEqual({
      kind: "network_error",
    });
  });

  it("reports invalid response JSON", async () => {
    const fetcher = vi.fn().mockResolvedValue({
      ok: true,
      headers: new Headers(),
      json: () => Promise.reject(new SyntaxError("invalid JSON")),
    });

    await expect(requestCoachReply({ ...requestOptions, fetcher })).resolves.toEqual({
      kind: "invalid_response",
    });
  });

  it.each([
    ["blank assistant content", { choices: [{ message: { content: "   " } }] }],
    ["missing assistant content", { choices: [{ message: {} }] }],
    ["malformed choices", { choices: "not-an-array" }],
  ])("rejects %s", async (_label, payload) => {
    const fetcher = vi.fn().mockResolvedValue({
      ok: true,
      headers: new Headers(),
      json: async () => payload,
    });

    await expect(requestCoachReply({ ...requestOptions, fetcher })).resolves.toEqual({
      kind: "invalid_response",
    });
  });

  it("preserves Retry-After for an HTTP 429 response", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response("rate limited", {
      status: 429,
      headers: { "retry-after": "37" },
    }));

    await expect(requestCoachReply({ ...requestOptions, fetcher })).resolves.toEqual({
      kind: "provider_error",
      status: 429,
      retryAfter: "37",
    });
  });

  it.each([
    ["missing usage", undefined],
    ["missing completion tokens", { prompt_tokens: 31 }],
    ["non-numeric prompt tokens", { prompt_tokens: "31", completion_tokens: 12 }],
    ["negative completion tokens", { prompt_tokens: 31, completion_tokens: -1 }],
  ])("returns null actual token usage for %s", async (_label, usage) => {
    const fetcher = vi.fn().mockResolvedValue({
      ok: true,
      headers: new Headers(),
      json: async () => ({
        choices: [{ message: { content: "A valid reply." } }],
        ...(usage === undefined ? {} : { usage }),
      }),
    });

    await expect(requestCoachReply({ ...requestOptions, fetcher })).resolves.toMatchObject({
      kind: "success",
      actualTokens: null,
    });
  });
});
