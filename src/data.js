const DAY = 24 * 60 * 60 * 1000;

const daysAgo = (days, hour = 16) => {
  const date = new Date(Date.now() - days * DAY);
  date.setHours(hour, 0, 0, 0);
  return date.toISOString();
};

export const initialData = () => ({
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
    { id: "demo-1", title: "Review cell biology notes", subject: "Biology", done: false, due: "Today" },
    { id: "demo-2", title: "Finish calculus problem set", subject: "Mathematics", done: false, due: "Today" },
    { id: "demo-3", title: "Read chapter 4", subject: "Literature", done: true, due: "Today" },
    { id: "demo-4", title: "Prepare flashcards for chemistry", subject: "Chemistry", done: false, due: "Tomorrow" },
  ],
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

export function mergeSavedData(saved) {
  const base = initialData();
  const value = saved && typeof saved === "object" ? saved : {};
  return {
    ...base,
    ...value,
    profile: { ...base.profile, ...(value.profile && typeof value.profile === "object" ? value.profile : {}) },
    tasks: Array.isArray(value.tasks) ? value.tasks : base.tasks,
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
