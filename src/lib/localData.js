export const LEGACY_LOCAL_DATA_KEY = "focus-flow-state";

export function accountLocalDataKey(userId) {
  if (typeof userId !== "string" || !userId.trim()) {
    throw new Error("A verified account ID is required for account-local storage.");
  }
  return `focus-flow-account:${encodeURIComponent(userId)}`;
}

function getStorage() {
  return typeof window !== "undefined" ? window.localStorage : null;
}

export function readLegacyLocalData(fallback, storage = getStorage()) {
  if (!storage) return fallback();
  try {
    const saved = storage.getItem(LEGACY_LOCAL_DATA_KEY);
    return saved ? JSON.parse(saved) : fallback();
  } catch (error) {
    console.error("Could not load legacy device data.", error);
    return fallback();
  }
}

export function writeLegacyLocalData(snapshot, storage = getStorage()) {
  if (!storage) return;
  try {
    storage.setItem(LEGACY_LOCAL_DATA_KEY, JSON.stringify(snapshot));
  } catch (error) {
    console.error("Could not save anonymous device data.", error);
  }
}

export function readAccountLocalData(userId, fallback, storage = getStorage()) {
  if (!storage) return fallback();
  try {
    const saved = storage.getItem(accountLocalDataKey(userId));
    return saved ? JSON.parse(saved) : null;
  } catch (error) {
    console.error("Could not load account-local data.", error);
    return null;
  }
}

export function writeAccountLocalData(userId, snapshot, storage = getStorage()) {
  if (!storage) return;
  try {
    storage.setItem(accountLocalDataKey(userId), JSON.stringify(snapshot));
  } catch (error) {
    console.error("Could not save account-local data.", error);
  }
}

export function clearAccountLocalData(userId, storage = getStorage()) {
  if (!storage) return;
  try {
    storage.removeItem(accountLocalDataKey(userId));
    return true;
  } catch (error) {
    console.error("Could not clear account-local data.", error);
    throw new Error("Could not clear this account’s browser data.");
  }
}

export function chooseVerifiedAccountStart(accountLocalData, fallback) {
  return accountLocalData ? accountLocalData : fallback();
}
