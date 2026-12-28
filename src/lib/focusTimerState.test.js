import { describe, expect, it } from "vitest";
import { getFocusTimerStorageKey } from "./focusTimerState";

describe("focus timer owner storage", () => {
  it("preserves the anonymous timer key and isolates authenticated accounts", () => {
    expect(getFocusTimerStorageKey("anonymous")).toBe("focus-flow-timer");
    expect(getFocusTimerStorageKey("account/a")).toBe("focus-flow-timer:account%2Fa");
    expect(getFocusTimerStorageKey("account-b")).not.toBe(getFocusTimerStorageKey("account-a"));
  });
});
