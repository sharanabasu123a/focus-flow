import { describe, expect, it } from "vitest";
import {
  addDaysToDateKey,
  dateKey,
  getDailyFocusMinutes,
  getFocusMinutesForPeriod,
  getLifetimeFocusMinutes,
  getPeriodGoalProgress,
  getTaskReminderTime,
  getTaskStatus,
  getWeekDates,
  mergeSavedData,
  normalizeTask,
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

  describe("smart planner task data", () => {
    it("migrates Today and Tomorrow tasks into local date keys without losing completion", () => {
      const now = new Date(2026, 11, 28, 12);
      const data = mergeSavedData({
        tasks: [
          { id: "today", title: "Today's task", due: "Today", done: false },
          { id: "tomorrow", title: "Tomorrow's task", due: "Tomorrow", done: true },
        ],
      }, now);

      expect(data.tasks.map(({ dueDate, completed }) => [dueDate, completed])).toEqual([
        ["2026-12-28", false],
        ["2026-12-29", true],
      ]);
      expect(normalizeTask({ id: "today", title: "Task", due: "Today" }, now).dueDate).toBe("2026-12-28");
    });

    it("rejects malformed tasks and safely normalizes optional planner fields", () => {
      const task = normalizeTask({
        id: " task-1 ",
        title: " Read chapter ",
        dueDate: "2026-02-31",
        dueTime: "25:90",
        priority: "urgent",
        reminderEnabled: true,
      }, new Date(2026, 0, 5, 12));

      expect(task).toMatchObject({
        id: "task-1",
        title: "Read chapter",
        dueDate: "2026-01-05",
        dueTime: "",
        priority: "medium",
        completed: false,
        reminderEnabled: false,
      });
      expect(normalizeTask({ id: "", title: "Invalid" })).toBeNull();
      expect(normalizeTask({ id: "missing-title" })).toBeNull();
    });

    it("classifies overdue tasks using local dates and deadlines", () => {
      const now = new Date(2026, 0, 6, 10);
      expect(getTaskStatus({ dueDate: "2026-01-05", completed: false }, now)).toBe("overdue");
      expect(getTaskStatus({ dueDate: "2026-01-06", dueTime: "09:00", completed: false }, now)).toBe("overdue");
      expect(getTaskStatus({ dueDate: "2026-01-06", dueTime: "11:00", completed: false }, now)).toBe("today");
      expect(getTaskStatus({ dueDate: "2026-01-07", completed: false }, now)).toBe("upcoming");
      expect(getTaskStatus({ dueDate: "2026-01-05", completed: true }, now)).toBe("completed");
    });

    it("calculates opt-in reminders in local time and requires an explicit deadline time", () => {
      const reminder = getTaskReminderTime({
        dueDate: "2026-01-06",
        dueTime: "10:00",
        reminderEnabled: true,
        reminderMinutesBefore: 30,
      });

      expect(reminder.getTime()).toBe(new Date(2026, 0, 6, 9, 30).getTime());
      expect(getTaskReminderTime({
        dueDate: "2026-01-06",
        reminderEnabled: true,
        reminderMinutesBefore: 30,
      })).toBeNull();
    });

    it("creates Monday-to-Sunday weeks and handles year boundaries", () => {
      const dates = getWeekDates(new Date(2027, 0, 1));
      expect(dates.map(dateKey)).toEqual([
        "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31",
        "2027-01-01", "2027-01-02", "2027-01-03",
      ]);
      expect(addDaysToDateKey("2026-12-31", 1)).toBe("2027-01-01");
    });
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
