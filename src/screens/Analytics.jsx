import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Activity, ArrowDownRight, ArrowUpRight, CalendarDays, Clock3, Target, TrendingUp } from "lucide-react";
import {
  formatMinutes,
  getDailyFocusMinutes,
  getFocusMinutesForPeriod,
  getLifetimeFocusMinutes,
  getPeriodGoalProgress,
  getWeekData,
} from "../data";

const ranges = [{ id: 7, label: "7 days" }, { id: 14, label: "14 days" }, { id: 30, label: "30 days" }];

export default function Analytics({ sessions, tasks, profile }) {
  const [range, setRange] = useState(7);
  const data = getWeekData(sessions, range);
  const focusSessions = sessions.filter((session) => session.type === "focus");
  const todayMinutes = getDailyFocusMinutes(sessions, new Date());
  const periodMinutes = getFocusMinutesForPeriod(sessions, range, new Date());
  const totalMinutes = getLifetimeFocusMinutes(sessions);
  const avgSession = focusSessions.length ? Math.round(totalMinutes / focusSessions.length) : 0;
  const periodGoalProgress = getPeriodGoalProgress(periodMinutes, profile.dailyGoalMinutes, range);
  const periodData = data;
  const periodActiveDays = new Set(periodData.filter((day) => day.minutes > 0).map((day) => day.day)).size;
  const doneTasks = tasks.filter((task) => task.done).length;
  const taskRate = tasks.length ? Math.round(doneTasks / tasks.length * 100) : 0;

  return (
    <div className="screen-page">
      <div className="page-intro"><div><span className="eyebrow">NOTICE HOW FAR YOU’VE COME</span><h1>Your insights<span className="title-period">.</span></h1><p>Real progress isn’t always loud. Here’s what yours looks like.</p></div><span className="page-intro-chip"><Activity size={14} /> YOUR ACTIVITY</span></div>
      <div className="analytics-stats">
        <article className="card analytics-stat"><span className="analytics-stat-icon green"><Clock3 size={17} /></span><span className="eyebrow">FOCUS TODAY</span><strong>{formatMinutes(todayMinutes)}</strong><small><ArrowUpRight size={13} /> {formatMinutes(profile.dailyGoalMinutes)} daily goal</small></article>
        <article className="card analytics-stat"><span className="analytics-stat-icon orange"><Target size={17} /></span><span className="eyebrow">{range}-DAY GOAL</span><strong>{periodGoalProgress}%</strong><small><ArrowUpRight size={13} /> {formatMinutes(periodMinutes)} in this period</small></article>
        <article className="card analytics-stat"><span className="analytics-stat-icon violet"><TrendingUp size={17} /></span><span className="eyebrow">LIFETIME FOCUS</span><strong>{formatMinutes(totalMinutes)}</strong><small><Activity size={13} /> {formatMinutes(avgSession)} average session</small></article>
        <article className="card analytics-stat"><span className="analytics-stat-icon red"><CalendarDays size={17} /></span><span className="eyebrow">SHOWED UP</span><strong>{periodActiveDays} <i>days</i></strong><small><ArrowUpRight size={13} /> {taskRate}% tasks completed</small></article>
      </div>
      <section className="card analytics-chart-card">
        <div className="section-title-row"><div><span className="eyebrow">CONSISTENCY OVER PERFECTION</span><h2>Your focus, over time</h2><p>Every session counts, however small.</p></div><div className="range-switch">{ranges.map((item) => <button key={item.id} className={range === item.id ? "active" : ""} onClick={() => setRange(item.id)}>{item.label}</button>)}</div></div>
        <div className="analytics-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={data} margin={{ top: 18, right: 8, left: -20, bottom: 0 }} barCategoryGap="34%"><CartesianGrid stroke="#272a25" vertical={false} /><XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: "#85877f", fontSize: 11 }} dy={11} /><YAxis axisLine={false} tickLine={false} tick={{ fill: "#666a63", fontSize: 10 }} /><Tooltip cursor={{ fill: "rgba(255,255,255,.025)" }} contentStyle={{ background: "#191c18", border: "1px solid #30342e", borderRadius: 10, color: "#f4f3ed", fontSize: 12 }} formatter={(value) => [`${value} min`, "Focus time"]} /><Bar dataKey="minutes" fill="var(--accent)" radius={[6, 6, 2, 2]} maxBarSize={38} /></BarChart></ResponsiveContainer></div>
        <div className="chart-legend"><span><i /> Focus minutes</span><span>Sample history is included to help you explore the app.</span></div>
      </section>
      <div className="analytics-lower-grid">
        <section className="card analytics-summary-card"><div className="section-title-row"><div><span className="eyebrow">YOUR LITTLE WINS</span><h2>At a glance</h2></div><span className="summary-spark">✦</span></div><div className="summary-row"><span>Focus sessions</span><strong>{focusSessions.length}</strong></div><div className="summary-row"><span>Minutes focused</span><strong>{totalMinutes}</strong></div><div className="summary-row"><span>Tasks you finished</span><strong>{doneTasks} <small>/ {tasks.length}</small></strong></div></section>
        <section className="card analytics-encourage"><span className="encourage-orb">✳</span><span className="eyebrow">A NOTE TO YOUR FUTURE SELF</span><h2>Consistency is built<br />one return at a time.</h2><p>Every time you come back to what matters, that’s progress. Keep going at your own pace.</p></section>
      </div>
    </div>
  );
}
