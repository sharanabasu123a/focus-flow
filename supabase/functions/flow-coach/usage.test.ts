import { describe, expect, it, vi } from "vitest";
import { estimateReservedTokens, MAX_COMPLETION_TOKENS, settleUsageReservation } from "./usage";

describe("Flow Coach usage reservations", () => {
  it("reserves UTF-8 prompt bytes plus completion and framing headroom", () => {
    const systemPrompt = "Study coach";
    const userPrompt = "Focus on café";
    const promptBytes = new TextEncoder().encode(`${systemPrompt}\n${userPrompt}`).byteLength;

    expect(estimateReservedTokens(systemPrompt, userPrompt)).toBe(promptBytes + MAX_COMPLETION_TOKENS + 128);
  });

  it("reserves more capacity when input tokens could increase", () => {
    const short = estimateReservedTokens("Coach", "Hi");
    const long = estimateReservedTokens("Coach", "é".repeat(100));

    expect(long).toBeGreaterThan(short);
  });

  it("accepts settlement only when the RPC returns true", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: true, error: null });

    await expect(settleUsageReservation(rpc)).resolves.toBe(true);
    expect(rpc).toHaveBeenCalledOnce();
  });

  it("rejects a false settlement result without exposing database details", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: false, error: null });
    const logError = vi.fn();

    await expect(settleUsageReservation(rpc, logError)).resolves.toBe(false);
    expect(logError).toHaveBeenCalledWith(
      "Flow Coach usage settlement was not confirmed.",
      "NoReservationSettled",
    );
  });

  it("rejects RPC errors and logs only a safe error code", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: null,
      error: { code: "42501", message: "private database detail" },
    });
    const logError = vi.fn();

    await expect(settleUsageReservation(rpc, logError)).resolves.toBe(false);
    expect(logError).toHaveBeenCalledWith("Flow Coach usage settlement failed.", "42501");
    expect(JSON.stringify(logError.mock.calls)).not.toContain("private database detail");
  });

  it("handles thrown RPC exceptions without logging private details", async () => {
    const error = new Error("private connection string and query details");
    error.name = "DatabaseException";
    const rpc = vi.fn().mockRejectedValue(error);
    const logError = vi.fn();

    await expect(settleUsageReservation(rpc, logError)).resolves.toBe(false);
    expect(logError).toHaveBeenCalledOnce();
    expect(logError).toHaveBeenCalledWith(
      "Flow Coach usage settlement failed.",
      expect.stringMatching(/^[a-z0-9_]{1,16}$/i),
    );
    expect(JSON.stringify(logError.mock.calls)).not.toContain("private connection string and query details");
  });
});
