import { describe, expect, it } from "vitest";
import {
  LEGACY_LOCAL_DATA_KEY,
  accountLocalDataKey,
  clearAccountLocalData,
  chooseVerifiedAccountStart,
  readAccountLocalData,
  readLegacyLocalData,
  writeAccountLocalData,
  writeLegacyLocalData,
} from "./localData";

function memoryStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
}

describe("account-owned local data", () => {
  it("keeps legacy and account snapshots in separate keys", () => {
    const storage = memoryStorage();
    writeLegacyLocalData({ profile: { name: "Anonymous" } }, storage);
    writeAccountLocalData("account-a", { profile: { name: "Alice" } }, storage);

    expect(storage.getItem(LEGACY_LOCAL_DATA_KEY)).toContain("Anonymous");
    expect(storage.getItem(accountLocalDataKey("account-a"))).toContain("Alice");
  });

  it("does not read one account's snapshot for another account", () => {
    const storage = memoryStorage();
    writeAccountLocalData("account-a", { profile: { name: "Alice" } }, storage);

    expect(readAccountLocalData("account-b", () => null, storage)).toBeNull();
    expect(readAccountLocalData("account-a", () => null, storage)?.profile.name).toBe("Alice");
  });

  it("returns legacy data anonymously and never classifies it for an account", () => {
    const storage = memoryStorage();
    writeLegacyLocalData({ hasOnboarded: true, profile: { name: "Legacy" } }, storage);

    expect(readLegacyLocalData(() => ({ hasOnboarded: false }), storage)?.profile.name).toBe("Legacy");
    expect(readAccountLocalData("account-a", () => null, storage)).toBeNull();
  });

  it("requires a verified, non-empty account ID for account storage", () => {
    expect(() => accountLocalDataKey("")).toThrow("verified account ID");
    expect(() => accountLocalDataKey("   ")).toThrow("verified account ID");
  });

  it("can distinguish a sign-out snapshot from an account switch", () => {
    const storage = memoryStorage();
    writeLegacyLocalData({ profile: { name: "Signed-out user" } }, storage);
    writeAccountLocalData("account-a", { profile: { name: "Account A" } }, storage);
    writeAccountLocalData("account-b", { profile: { name: "Account B" } }, storage);

    expect(readLegacyLocalData(() => null, storage)?.profile.name).toBe("Signed-out user");
    expect(readAccountLocalData("account-a", () => null, storage)?.profile.name).toBe("Account A");
    expect(readAccountLocalData("account-b", () => null, storage)?.profile.name).toBe("Account B");
  });

  it("does not use legacy data as verified account data", () => {
    const storage = memoryStorage();
    writeLegacyLocalData({ profile: { name: "Previous user" } }, storage);
    const verifiedStart = chooseVerifiedAccountStart(null, () => ({ profile: { name: "Fresh account" } }));

    expect(readAccountLocalData("account-b", () => null, storage)).toBeNull();
    expect(verifiedStart.profile.name).toBe("Fresh account");
  });

  it("uses an account-local snapshot only for that account", () => {
    const accountSnapshot = { profile: { name: "Alice" }, hasOnboarded: true };
    const verifiedStart = chooseVerifiedAccountStart(accountSnapshot, () => ({ profile: { name: "Fresh" } }));

    expect(verifiedStart).toEqual(accountSnapshot);
  });

  it("clears only the selected account snapshot", () => {
    const storage = memoryStorage();
    writeLegacyLocalData({ profile: { name: "Legacy" } }, storage);
    writeAccountLocalData("account-a", { profile: { name: "Alice" } }, storage);
    writeAccountLocalData("account-b", { profile: { name: "Bob" } }, storage);

    expect(clearAccountLocalData("account-a", storage)).toBe(true);
    expect(readAccountLocalData("account-a", () => null, storage)).toBeNull();
    expect(readAccountLocalData("account-b", () => null, storage)?.profile.name).toBe("Bob");
    expect(readLegacyLocalData(() => null, storage)?.profile.name).toBe("Legacy");
  });
});
