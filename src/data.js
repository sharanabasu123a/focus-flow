const DAY = 24 * 60 * 60 * 1000;
const TASK_PRIORITIES = new Set(["low", "medium", "high"]);

const daysAgo = (days, hour = 16) => {
  const date = new Date(Date.now() - days * DAY);
  date.setHours(hour, 0, 0, 0);
  return date.toISOString();
};

export function isDateKey(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

export function addDaysToDateKey(value, amount) {
  if (!isDateKey(value) || !Number.isInteger(amount)) return "";
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + amount);
  return dateKey(date);
}

export function getWeekDates(referenceDate = new Date(), weekOffset = 0) {
  const monday = new Date(referenceDate);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7) + weekOffset * 7);
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + index);
    return date;
  });
}

export function normalizeTask(task, now = new Date()) {
  if (!task || typeof task !== "object" || Array.isArray(task)) return null;
  if (typeof task.id !== "string" || !task.id.trim() || task.id.length > 128) return null;
  if (typeof task.title !== "string" || !task.title.trim()) return null;

  const legacyDue = typeof task.due === "string" ? task.due.toLowerCase() : "";
  const dueDate = isDateKey(task.dueDate)
    ? task.dueDate
    : legacyDue === "tomorrow"
      ? addDaysToDateKey(dateKey(now), 1)
      : isDateKey(task.due)
        ? task.due
        : dateKey(now);
  const dueTime = typeof task.dueTime === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(task.dueTime)
    ? task.dueTime
    : "";
  const reminderMinutesBefore = [5, 10, 15, 30, 60].includes(task.reminderMinutesBefore)
    ? task.reminderMinutesBefore
    : 10;
  const completed = task.completed === true || task.done === true;
  const nowIso = now.toISOString();

  return {
    ...task,
    id: task.id.trim(),
    title: task.title.trim().slice(0, 200),
    description: typeof task.description === "string" ? task.description.slice(0, 2000) : "",
    dueDate,
    dueTime,
    priority: TASK_PRIORITIES.has(task.priority) ? task.priority : "medium",
    completed,
    done: completed,
    reminderEnabled: task.reminderEnabled === true && Boolean(dueTime),
    reminderMinutesBefore,
    createdAt: typeof task.createdAt === "string" && Number.isFinite(Date.parse(task.createdAt)) ? task.createdAt : nowIso,
    updatedAt: typeof task.updatedAt === "string" && Number.isFinite(Date.parse(task.updatedAt)) ? task.updatedAt : nowIso,
  };
}

export function getTaskDeadline(task) {
  if (!task || !isDateKey(task.dueDate)) return null;
  const [year, month, day] = task.dueDate.split("-").map(Number);
  const [hour = 23, minute = 59] = task.dueTime ? task.dueTime.split(":").map(Number) : [];
  return new Date(year, month - 1, day, hour, minute, 0, 0);
}

export function getTaskStatus(task, now = new Date()) {
  if (task.completed || task.done) return "completed";
  const today = dateKey(now);
  if (task.dueDate < today) return "overdue";
  if (task.dueDate > today) return "upcoming";
  const deadline = getTaskDeadline(task);
  return deadline && deadline.getTime() < now.getTime() ? "overdue" : "today";
}

export function getTaskReminderTime(task) {
  const deadline = getTaskDeadline(task);
  if (!deadline || !task.reminderEnabled || !task.dueTime) return null;
  return new Date(deadline.getTime() - task.reminderMinutesBefore * 60 * 1000);
}

export const initialData = () => {
  const today = dateKey(new Date());
  return ({
  hasOnboarded: false,
  profile: {
    name: "Alex Morgan",
    email: "alex@focusflow.app",
    goal: "Build a consistent study habit",
    dailyHours: "2–3 hours",
    distraction: "Social media",
    focusMinutes: 25,
    dailyGoalMinutes: 120,
    accent: "lime",
  },
  tasks: [
    { id: "demo-1", title: "Review cell biology notes", subject: "Biology", done: false, due: "Today", dueDate: today },
    { id: "demo-2", title: "Finish calculus problem set", subject: "Mathematics", done: false, due: "Today", dueDate: today },
    { id: "demo-3", title: "Read chapter 4", subject: "Literature", done: true, due: "Today", dueDate: today },
    { id: "demo-4", title: "Prepare flashcards for chemistry", subject: "Chemistry", done: false, due: "Tomorrow", dueDate: addDaysToDateKey(today, 1) },
  ].map((task) => normalizeTask(task)),
  sessions: [
    { id: "sample-1", startedAt: daysAgo(6, 9), durationMinutes: 38, type: "focus", sample: true },
    { id: "sample-2", startedAt: daysAgo(5, 15), durationMinutes: 52, type: "focus", sample: true },
    { id: "sample-3", startedAt: daysAgo(3, 10), durationMinutes: 31, type: "focus", sample: true },
    { id: "sample-4", startedAt: daysAgo(2, 14), durationMinutes: 45, type: "focus", sample: true },
    { id: "sample-5", startedAt: daysAgo(1, 11), durationMinutes: 27, type: "focus", sample: true },
  ],
  selectedApps: ["Instagram", "TikTok", "YouTube"],
  rules: { silenceNotifications: true, pauseSocialApps: false, mindfulBreaks: true },
  xp: 340,
  claimedRewards: [],
  settings: { sound: true, notifications: false },
  });
};

export function mergeSavedData(saved, now = new Date()) {
  const base = initialData();
  const value = saved && typeof saved === "object" ? saved : {};
  const tasks = Array.isArray(value.tasks) ? value.tasks.map((task) => normalizeTask(task, now)).filter(Boolean) : base.tasks;
  if (Array.isArray(value.tasks) && tasks.length !== value.tasks.length) {
    console.error("One or more invalid saved tasks were ignored.");
  }
  return {
    ...base,
    ...value,
    profile: { ...base.profile, ...(value.profile && typeof value.profile === "object" ? value.profile : {}) },
    tasks,
    sessions: Array.isArray(value.sessions) ? value.sessions : base.sessions,
    selectedApps: Array.isArray(value.selectedApps) ? value.selectedApps : base.selectedApps,
    rules: { ...base.rules, ...(value.rules && typeof value.rules === "object" ? value.rules : {}) },
    claimedRewards: Array.isArray(value.claimedRewards) ? value.claimedRewards : base.claimedRewards,
    settings: { ...base.settings, ...(value.settings && typeof value.settings === "object" ? value.settings : {}) },
  };
}

export function readSavedData() {
  try {
    const saved = window.localStorage.getItem("focus-flow-state");
    if (!saved) return initialData();
    return mergeSavedData(JSON.parse(saved));
  } catch (error) {
    console.error("Could not load saved Focus Flow data.", error);
    return initialData();
  }
}

export const formatMinutes = (minutes) => {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return hours ? `${hours}h ${remainder ? `${remainder}m` : ""}`.trim() : `${remainder}m`;
};

export const dateKey = (date) => {
  if (typeof date === "string" && isDateKey(date)) return date;
  const value = new Date(date);
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
};

export function getStreak(sessions) {
  const activeDays = new Set(sessions.filter((session) => session.type === "focus").map((session) => dateKey(session.startedAt)));
  const cursor = new Date();
  if (!activeDays.has(dateKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (activeDays.has(dateKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function getWeekData(sessions, days = 7) {
  return Array.from({ length: days }, (_, index) => {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - (days - index - 1));
    const key = dateKey(date);
    const minutes = sessions
      .filter((session) => session.type === "focus" && dateKey(session.startedAt) === key)
      .reduce((sum, session) => sum + session.durationMinutes, 0);
    return { day: date.toLocaleDateString("en", { weekday: "short" }), minutes, goal: 120 };
  });
}

export function getDailyFocusMinutes(sessions, date = new Date()) {
  const key = dateKey(date);
  return sessions
    .filter((session) => session.type === "focus" && dateKey(session.startedAt) === key)
    .reduce((sum, session) => sum + session.durationMinutes, 0);
}

export function getLifetimeFocusMinutes(sessions) {
  return sessions
    .filter((session) => session.type === "focus")
    .reduce((sum, session) => sum + session.durationMinutes, 0);
}

export function getFocusMinutesForPeriod(sessions, days = 7, referenceDate = new Date()) {
  const endKey = dateKey(referenceDate);
  const cursor = new Date(referenceDate);
  cursor.setHours(0, 0, 0, 0);
  cursor.setDate(cursor.getDate() - Math.max(0, days - 1));
  const startKey = dateKey(cursor);

  return sessions
    .filter((session) => {
      if (session.type !== "focus") return false;
      const key = dateKey(session.startedAt);
      return key >= startKey && key <= endKey;
    })
    .reduce((sum, session) => sum + session.durationMinutes, 0);
}

export function getPeriodGoalProgress(focusMinutes, dailyGoalMinutes, periodDays) {
  if (!Number.isFinite(focusMinutes) || !Number.isFinite(dailyGoalMinutes) || !Number.isFinite(periodDays)) return 0;
  if (focusMinutes <= 0 || dailyGoalMinutes <= 0 || periodDays <= 0) return 0;
  return Math.min(100, Math.round((focusMinutes / (dailyGoalMinutes * periodDays)) * 100));
}
