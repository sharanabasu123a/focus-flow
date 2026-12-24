import { useState } from "react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import {
  ArrowDownRight, ArrowRight, ArrowUpRight, BookOpen, Check, Clock3, Flame, Plus,
  Sparkles, Target, Trophy, Zap,
} from "lucide-react";
import { dateKey, formatMinutes, getStreak, getWeekData } from "../data";
import FocusTimer from "../components/FocusTimer";

const greeting = () => {
  const hour = new Date().getHours();
  return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
};

function MetricCard({ label, value, meta, icon: Icon, tone, trend }) {
  return (
    <article className={`metric-card card metric-${tone}`}>
      <div className="metric-top"><span>{label}</span><span className="metric-icon"><Icon size={17} /></span></div>
      <strong>{value}</strong>
      <div className="metric-bottom"><span className={`metric-trend ${trend === "up" ? "trend-up" : ""}`}>{trend === "up" ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}{meta}</span><span className="metric-spark" /></div>
    </article>
  );
}

export default function Dashboard({ profile, tasks, sessions, xp, onNavigate, onAddTask, onToggleTask }) {
  const [taskTitle, setTaskTitle] = useState("");
  const todayKey = dateKey(new Date());
  const todaySessions = sessions.filter((session) => session.type === "focus" && dateKey(session.startedAt) === todayKey);
  const todayMinutes = todaySessions.reduce((sum, session) => sum + session.durationMinutes, 0);
  const todayTasks = tasks.filter((task) => task.due === "Today" || !task.due);
  const doneToday = todayTasks.filter((task) => task.done).length;
  const score = Math.min(100, Math.round((todayMinutes / Math.max(1, profile.dailyGoalMinutes) * 70) + (doneToday / Math.max(1, todayTasks.length) * 30)));
  const weekData = getWeekData(sessions);
  const streak = getStreak(sessions);
  const weekMinutes = weekData.reduce((sum, day) => sum + day.minutes, 0);
  const level = Math.floor(xp / 500) + 1;
  const levelProgress = xp % 500 / 500 * 100;
  const firstName = profile.name?.trim().split(/\s+/)[0] || "friend";

  function addTask(event) {
    event.preventDefault();
    if (!taskTitle.trim()) return;
    onAddTask(taskTitle.trim());
    setTaskTitle("");
  }

  return (
    <div className="dashboard-screen">
      <section className="welcome-strip">
        <div className="welcome-strip-copy"><span className="eyebrow"><span className="eyebrow-dot" /> YOUR SPACE, YOUR PACE</span><h1>{greeting()}, {firstName}<span className="greeting-wave">✳</span></h1><p>A fresh day is a fresh chance to find your flow. What matters most today?</p></div>
        <div className="welcome-strip-decoration"><div className="welcome-decoration-ring"><span>F</span></div><i className="decoration-spark">✦</i><i className="decoration-spark spark-right">✧</i></div>
      </section>
      <div className="dashboard-heading"><div><span className="eyebrow">{new Date().toLocaleDateString("en", { weekday: "long", month: "long", day: "numeric" }).toUpperCase()}</span><h2>Your day at a glance</h2></div><button className="text-button" onClick={() => onNavigate("analytics")}>View insights <ArrowRight size={15} /></button></div>
      <section className="metrics-grid">
        <MetricCard label="Focus time today" value={formatMinutes(todayMinutes)} meta="let’s build on it" icon={Clock3} tone="green" trend="up" />
        <MetricCard label="Tasks completed" value={`${doneToday}/${todayTasks.length}`} meta={doneToday ? "you showed up" : "one step is enough"} icon={Check} tone="orange" trend="up" />
        <MetricCard label="Current streak" value={`${streak} ${streak === 1 ? "day" : "days"}`} meta={streak ? "nice and steady" : "start your streak"} icon={Flame} tone="red" trend="up" />
        <MetricCard label="Flow points" value={xp.toLocaleString()} meta={`Level ${level} explorer`} icon={Zap} tone="violet" trend="up" />
      </section>
      <section className="dashboard-main-grid">
        <div className="dashboard-left-stack">
          <div className="card focus-hero-card">
            <div className="focus-hero-copy"><span className="eyebrow">A MOMENT FOR YOU</span><h2>Ready to find<br /><span>your focus?</span></h2><p>Start with one small session. You can do more than you think.</p><button className="button-primary" onClick={() => onNavigate("focus")}>Enter focus room <ArrowRight size={16} /></button><div className="focus-hero-note"><span className="tiny-avatar">✦</span> You’re closer than you think</div></div>
            <div className="focus-hero-visual"><div className="hero-visual-orbit orbit-a" /><div className="hero-visual-orbit orbit-b" /><div className="hero-visual-core"><div className="hero-core-inner"><span>YOUR NEXT</span><strong>{profile.focusMinutes}<i>m</i></strong><small>FOCUS SESSION</small></div></div><span className="hero-visual-star star-a">✦</span><span className="hero-visual-star star-b">·</span><span className="hero-visual-star star-c">✧</span></div>
          </div>
          <section className="card tasks-card">
            <div className="section-title-row"><div><span className="eyebrow">ONE THING AT A TIME</span><h2>Today’s priorities <span className="count-pill">{todayTasks.length}</span></h2></div><button className="icon-link" onClick={() => onNavigate("focus")} aria-label="Go to focus room"><ArrowRight size={17} /></button></div>
            <form className="quick-task-form" onSubmit={addTask}><Plus size={16} /><input value={taskTitle} onChange={(event) => setTaskTitle(event.target.value)} placeholder="Add a little something to your list..." aria-label="New task" /><button type="submit" disabled={!taskTitle.trim()}>Add task</button></form>
            <div className="task-list">
              {todayTasks.length === 0 ? <div className="empty-inline"><Sparkles size={16} /> Nothing on the list yet — enjoy the breathing room, or add a task above.</div> : todayTasks.map((task) => <div className={`dashboard-task ${task.done ? "task-done" : ""}`} key={task.id}><button className={`task-checkbox ${task.done ? "checked" : ""}`} onClick={() => onToggleTask(task)} aria-label={`${task.done ? "Reopen" : "Complete"} ${task.title}`}>{task.done && <Check size={13} />}</button><div className="task-copy"><strong>{task.title}</strong><span><BookOpen size={12} /> {task.subject || "Personal"} <i>·</i> {task.due || "Today"}</span></div><span className={`task-priority ${task.done ? "priority-done" : ""}`}>{task.done ? "DONE" : "UP NEXT"}</span></div>)}
            </div>
          </section>
        </div>
        <div className="dashboard-right-stack">
          <section className="card score-card">
            <div className="section-title-row"><div><span className="eyebrow">SHOWING UP COUNTS</span><h2>Daily momentum</h2></div><Target className="section-icon" size={18} /></div>
            <div className="score-content"><div className="score-ring"><svg viewBox="0 0 124 124"><circle cx="62" cy="62" r="52" /><circle className="score-ring-progress" cx="62" cy="62" r="52" style={{ strokeDasharray: 327, strokeDashoffset: 327 - (327 * score / 100) }} /></svg><div><strong>{score}<i>%</i></strong><span>YOUR PACE</span></div></div><div className="score-message"><strong>{score > 65 ? "Look at you go." : score > 25 ? "A lovely start." : "Start where you are."}</strong><span>Your goal is {formatMinutes(profile.dailyGoalMinutes)} of focus today.</span></div></div>
            <div className="goal-progress"><div><span>Focus goal</span><strong>{formatMinutes(todayMinutes)} <i>/ {formatMinutes(profile.dailyGoalMinutes)}</i></strong></div><div className="progress-track"><span style={{ width: `${Math.min(100, todayMinutes / Math.max(1, profile.dailyGoalMinutes) * 100)}%` }} /></div></div>
          </section>
          <section className="card week-card">
            <div className="section-title-row"><div><span className="eyebrow">A LITTLE EVERY DAY</span><h2>This week</h2></div><button className="icon-link" onClick={() => onNavigate("analytics")} aria-label="View all analytics"><ArrowRight size={17} /></button></div>
            <div className="week-visual"><ResponsiveContainer width="100%" height="100%"><AreaChart data={weekData} margin={{ top: 10, right: 2, left: 2, bottom: 0 }}><defs><linearGradient id="weekFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--accent)" stopOpacity={0.25} /><stop offset="100%" stopColor="var(--accent)" stopOpacity={0.01} /></linearGradient></defs><XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: "#777b75", fontSize: 10 }} /><Tooltip contentStyle={{ background: "#191c18", border: "1px solid #30342e", borderRadius: 10, color: "#f4f3ed", fontSize: 12 }} formatter={(value) => [`${value} min`, "Focus"]} /><Area type="monotone" dataKey="minutes" stroke="var(--accent)" strokeWidth={2} fill="url(#weekFill)" /></AreaChart></ResponsiveContainer></div>
            <div className="week-total"><span><span className="week-legend-dot" /> TOTAL THIS WEEK</span><strong>{formatMinutes(weekMinutes)}</strong></div>
          </section>
          <button className="coach-nudge" onClick={() => onNavigate("coach")}><span className="coach-nudge-icon"><Sparkles size={18} /></span><span><strong>A thought for your day</strong><small>Your flow coach has a tiny tip for you.</small></span><ArrowUpRight size={16} /></button>
        </div>
      </section>
      <section className="level-strip card">
        <span className="level-icon"><Trophy size={18} /></span><div className="level-copy"><strong>Every little win adds up.</strong><span>Keep going to unlock your next level.</span></div><div className="level-progress-wrap"><div className="level-progress-text"><span>LEVEL {level} <i>EXPLORER</i></span><strong>{xp % 500}<small> / 500 XP</small></strong></div><div className="progress-track"><span style={{ width: `${levelProgress}%` }} /></div></div><button className="level-link" onClick={() => onNavigate("rewards")}>See rewards <ArrowRight size={14} /></button>
      </section>
    </div>
  );
}
