import { describe, expect, it } from "vitest";
import {
  normalizeCoachRequest,
  providerErrorStatus,
  readBoundedBody,
  RequestBodyTooLargeError,
} from "./validation";

describe("coach request validation", () => {
  it("normalizes a valid request", () => {
    const result = normalizeCoachRequest({
      message: "  Help me plan today.  ",
      context: {
        goal: "Study consistently",
        dailyGoalMinutes: 120,
        preferredFocusMinutes: 25,
        focusMinutesToday: 50,
        totalFocusSessions: 8,
        openTaskCount: 3,
        completedTaskCount: 2,
      },
    });

    expect(result.message).toBe("Help me plan today.");
    expect(result.context.goal).toBe("Study consistently");
  });

  it("rejects blank, oversized, and malformed messages", () => {
    expect(() => normalizeCoachRequest({ message: "  ", context: {} })).toThrow("message");
    expect(() => normalizeCoachRequest({ message: "x".repeat(1201), context: {} })).toThrow("1,200");
    expect(() => normalizeCoachRequest({ message: 42, context: {} })).toThrow("message");
  });

  it("rejects unsupported body and context fields", () => {
    expect(() => normalizeCoachRequest({ message: "Hello", context: {}, secret: "no" })).toThrow("unsupported fields");
    expect(() => normalizeCoachRequest({ message: "Hello", context: { taskName: "private" } })).toThrow("unsupported fields");
  });

  it("rejects invalid numeric context values", () => {
    expect(() => normalizeCoachRequest({ message: "Hello", context: { focusMinutesToday: "50" } })).toThrow("invalid numeric");
  });

  it("bounds numeric context values", () => {
    const result = normalizeCoachRequest({
      message: "Hello",
      context: { focusMinutesToday: 5000, openTaskCount: -4 },
    });
    expect(result.context.focusMinutesToday).toBe(1440);
    expect(result.context.openTaskCount).toBe(0);
  });

  it("maps provider statuses to safe client statuses", () => {
    expect(providerErrorStatus(429)).toBe(429);
    expect(providerErrorStatus(401)).toBe(503);
    expect(providerErrorStatus(403)).toBe(503);
    expect(providerErrorStatus(408)).toBe(504);
    expect(providerErrorStatus(504)).toBe(504);
    expect(providerErrorStatus(500)).toBe(502);
  });

  it("limits the UTF-8 byte size rather than JavaScript character count", async () => {
    const request = new Request("https://example.test/coach", {
      method: "POST",
      body: "é".repeat(6001),
    });

    await expect(readBoundedBody(request, 12000)).rejects.toBeInstanceOf(RequestBodyTooLargeError);
  });

  it("stops an oversized streamed request when Content-Length is missing", async () => {
    let cancelled = false;
    let emittedSecondChunk = false;
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(8000));
      },
      pull(controller) {
        if (!emittedSecondChunk) {
          emittedSecondChunk = true;
          controller.enqueue(new Uint8Array(5000));
        }
      },
      cancel() {
        cancelled = true;
      },
    });
    const request = new Request("https://example.test/coach", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: stream,
      duplex: "half",
    });

    expect(request.headers.has("content-length")).toBe(false);
    await expect(readBoundedBody(request, 12000)).rejects.toBeInstanceOf(RequestBodyTooLargeError);
    expect(cancelled).toBe(true);
  });
});
