import { describe, expect, it, vi } from "vitest";
import { AccountSessionGuard, enqueueAccountSnapshot } from "./accountSession";

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

describe("account session generation guard", () => {
  it("does not commit an old account request after switching accounts", async () => {
    const guard = new AccountSessionGuard();
    guard.transition("account-a");
    const token = guard.capture();
    const request = deferred();
    const commit = vi.fn();
    const result = guard.run(token, () => request.promise, commit);

    guard.transition("account-b");
    request.resolve({ data: "account-a" });

    await expect(result).resolves.toBe(false);
    expect(token.signal.aborted).toBe(true);
    expect(commit).not.toHaveBeenCalled();
  });

  it("does not commit a request that resolves after logout", async () => {
    const guard = new AccountSessionGuard();
    guard.transition("account-a");
    const token = guard.capture();
    const request = deferred();
    const commit = vi.fn();
    const result = guard.run(token, () => request.promise, commit);

    guard.invalidate();
    request.resolve("private account data");

    await expect(result).resolves.toBe(false);
    expect(commit).not.toHaveBeenCalled();
  });

  it("aborts pending network work when an account session ends", async () => {
    const guard = new AccountSessionGuard();
    guard.transition("account-a");
    const token = guard.capture();
    const operation = vi.fn((signal) => new Promise((resolve) => {
      signal.addEventListener("abort", () => resolve("aborted"), { once: true });
    }));

    const result = guard.run(token, operation);
    guard.invalidate();

    await expect(result).resolves.toBe(false);
    expect(operation).toHaveBeenCalledWith(token.signal);
    expect(token.signal.aborted).toBe(true);
  });

  it("protects conflict resolution from account changes during a save", async () => {
    const guard = new AccountSessionGuard();
    guard.transition("account-a");
    const token = guard.capture();
    const cloudWrite = deferred();
    const commitConflict = vi.fn();
    const resolution = guard.run(token, () => cloudWrite.promise, commitConflict);

    guard.transition("account-b");
    cloudWrite.resolve("saved");

    await expect(resolution).resolves.toBe(false);
    expect(commitConflict).not.toHaveBeenCalled();
  });

  it("protects explicit legacy import from logout during cloud write", async () => {
    const guard = new AccountSessionGuard();
    guard.transition("account-a");
    const token = guard.capture();
    const importWrite = deferred();
    const commitImport = vi.fn();
    const importing = guard.run(token, () => importWrite.promise, commitImport);

    guard.invalidate();
    importWrite.resolve("uploaded");

    await expect(importing).resolves.toBe(false);
    expect(commitImport).not.toHaveBeenCalled();
  });

  it("allows an operation for the current identity and commits only after success", async () => {
    const guard = new AccountSessionGuard();
    guard.transition("account-a");
    const token = guard.capture();
    const commit = vi.fn();

    await expect(guard.run(token, async () => "saved", commit)).resolves.toBe(true);
    expect(commit).toHaveBeenCalledWith("saved");
  });

  it("serializes writes and skips a queued snapshot that is no longer current", async () => {
    const guard = new AccountSessionGuard();
    guard.transition("account-a");
    const queue = new Map();
    const firstToken = guard.capture();
    const firstWrite = deferred();
    const write = vi.fn()
      .mockImplementationOnce(() => firstWrite.promise)
      .mockResolvedValueOnce(true);
    const first = enqueueAccountSnapshot(queue, guard, firstToken, "old", write);

    const secondToken = guard.capture();
    let latestSnapshot = "new";
    const second = enqueueAccountSnapshot(
      queue,
      guard,
      secondToken,
      "stale",
      write,
      () => latestSnapshot === "stale",
    );
    latestSnapshot = "new";
    firstWrite.resolve(true);

    await expect(first).resolves.toBe(true);
    await expect(second).resolves.toBe(false);
    expect(write).toHaveBeenCalledTimes(1);
    expect(write).toHaveBeenCalledWith("old", firstToken.signal);
  });

  it("does not execute a queued snapshot after account logout", async () => {
    const guard = new AccountSessionGuard();
    guard.transition("account-a");
    const queue = new Map();
    const token = guard.capture();
    const write = vi.fn().mockResolvedValue(true);
    guard.invalidate();

    await expect(enqueueAccountSnapshot(queue, guard, token, "private", write)).resolves.toBe(false);
    expect(write).not.toHaveBeenCalled();
  });
});
