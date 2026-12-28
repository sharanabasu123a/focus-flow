export function getFocusTimerStorageKey(owner) {
  return owner === "anonymous" ? "focus-flow-timer" : `focus-flow-timer:${encodeURIComponent(owner)}`;
}
