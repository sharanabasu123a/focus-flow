import { describe, expect, it } from "vitest";
import {
  getDailyFocusMinutes,
  getFocusMinutesForPeriod,
  getLifetimeFocusMinutes,
  getPeriodGoalProgress,
} from "./data";

function localIso(year, month, day, hour = 12, minute = 0) {
  return new Date(year, month - 1, day, hour, minute, 0).toISOString();
}

describe("focus analytics date calculations", () => {
  it("uses only sessions from the requested local day", () => {
    const reference = new Date(2026, 0, 10, 18, 0);
    const sessions = [
      { type: "focus", startedAt: localIso(2026, 1, 10, 0, 1), durationMinutes: 25 },
      { type: "focus", startedAt: localIso(2026, 1, 10, 23, 59), durationMinutes: 15 },
      { type: "focus", startedAt: localIso(2026, 1, 9, 23, 59), durationMinutes: 40 },
      { type: "short", startedAt: localIso(2026, 1, 10, 12), durationMinutes: 5 },
    ];

    expect(getDailyFocusMinutes(sessions, reference)).toBe(40);
  });

  it("includes the first and last day of a selected period", () => {
    const reference = new Date(2026, 0, 10, 12);
    const sessions = [
      { type: "focus", startedAt: localIso(2026, 1, 4, 0), durationMinutes: 10 },
      { type: "focus", startedAt: localIso(2026, 1, 10, 23, 59), durationMinutes: 20 },
      { type: "focus", startedAt: localIso(2026, 1, 3, 23, 59), durationMinutes: 100 },
    ];

    expect(getFocusMinutesForPeriod(sessions, 7, reference)).toBe(30);
  });

  it("returns zero for empty or non-focus-only data", () => {
    expect(getDailyFocusMinutes([], new Date())).toBe(0);
    expect(getFocusMinutesForPeriod([], 30, new Date())).toBe(0);
    expect(getLifetimeFocusMinutes([{ type: "short", durationMinutes: 15 }])).toBe(0);
  });

  it("separates lifetime total from the selected period", () => {
    const sessions = [
      { type: "focus", startedAt: localIso(2026, 1, 1), durationMinutes: 30 },
      { type: "focus", startedAt: localIso(2026, 1, 10), durationMinutes: 45 },
      { type: "short", startedAt: localIso(2026, 1, 10), durationMinutes: 5 },
    ];

    expect(getLifetimeFocusMinutes(sessions)).toBe(75);
    expect(getFocusMinutesForPeriod(sessions, 7, new Date(2026, 0, 10, 12))).toBe(45);
  });

  it("calculates goal progress against the full selected period", () => {
    expect(getPeriodGoalProgress(420, 120, 7)).toBe(50);
    expect(getPeriodGoalProgress(840, 120, 7)).toBe(100);
    expect(getPeriodGoalProgress(20, 120, 0)).toBe(0);
    expect(getPeriodGoalProgress(20, 0, 7)).toBe(0);
  });

  it("caps displayed period progress at 100 percent", () => {
    expect(getPeriodGoalProgress(2000, 60, 7)).toBe(100);
  });
});
