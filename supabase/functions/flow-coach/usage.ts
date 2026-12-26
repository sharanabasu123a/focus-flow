export const MAX_REQUEST_BODY_BYTES = 12000;
export const MAX_COMPLETION_TOKENS = 240;

const TOKEN_RESERVATION_OVERHEAD = 128;

type SettlementRpcResult = {
  data: unknown;
  error: { code?: unknown } | null;
};

type SettlementRpc = () => Promise<SettlementRpcResult>;
type SettlementLogger = (message: string, code: string) => void;

export function estimateReservedTokens(systemPrompt: string, userPrompt: string) {
  const promptBytes = new TextEncoder().encode(`${systemPrompt}\n${userPrompt}`).byteLength;
  return promptBytes + MAX_COMPLETION_TOKENS + TOKEN_RESERVATION_OVERHEAD;
}

export async function settleUsageReservation(
  rpc: SettlementRpc,
  logError: SettlementLogger = (message, code) => console.error(message, code),
) {
  try {
    const { data, error } = await rpc();
    if (error) {
      const code = typeof error.code === "string" && /^[a-z0-9_]{1,16}$/i.test(error.code)
        ? error.code
        : "SettlementError";
      logError("Flow Coach usage settlement failed.", code);
      return false;
    }
    if (data !== true) {
      logError("Flow Coach usage settlement was not confirmed.", "NoReservationSettled");
      return false;
    }
    return true;
  } catch (error) {
    const code = error instanceof Error && /^[a-z0-9_]{1,16}$/i.test(error.name)
      ? error.name
      : "UnknownError";
    logError("Flow Coach usage settlement failed.", code);
    return false;
  }
}
