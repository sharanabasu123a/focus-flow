import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, CalendarDays, CheckCircle2 } from "lucide-react";
import { dateKey, getTaskStatus, getWeekDates } from "../data";
import { AddTaskButton, TaskEditor, TaskSection } from "../components/TaskComponents";

const taskSections = [
  { id: "overdue", title: "Overdue", emptyText: "No overdue tasks. Keep that breathing room." },
  { id: "today", title: "Due today", emptyText: "Nothing due today. You're right on track." },
  { id: "upcoming", title: "Upcoming", emptyText: "Nothing else scheduled for this date." },
  { id: "completed", title: "Completed", emptyText: "Finished tasks will show up here." },
];

export default function Planner({ tasks, sessions, onSaveTask, onToggleTask, onDeleteTask, onStartFocus }) {
  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedDate, setSelectedDate] = useState(() => dateKey(new Date()));
  const [editor, setEditor] = useState(null);
  const dates = useMemo(() => getWeekDates(new Date(), weekOffset), [weekOffset]);
  const todayKey = dateKey(new Date());
  const dayTasks = tasks.filter((task) => task.dueDate === selectedDate);
  const groupedTasks = taskSections.map((section) => ({
    ...section,
    tasks: dayTasks.filter((task) => getTaskStatus(task) === section.id),
  }));
  const weekLabel = dates[0].toLocaleDateString(undefined, { month: "long", year: "numeric" })
    + (dates[0].getMonth() === dates[6].getMonth()
      ? ""
      : ` – ${dates[6].toLocaleDateString(undefined, { month: "long", year: "numeric" })}`);

  function changeWeek(amount) {
    setWeekOffset((offset) => offset + amount);
    setSelectedDate((current) => {
      const [year, month, day] = current.split("-").map(Number);
      const updated = new Date(year, month - 1, day);
      updated.setDate(updated.getDate() + amount * 7);
      return dateKey(updated);
    });
  }

  function editTask(task) {
    setEditor(task);
  }

  function deleteTask(task) {
    if (window.confirm(`Delete “${task.title}”? This cannot be undone.`)) onDeleteTask(task);
  }

  async function saveTask(task) {
    await onSaveTask(task);
    setSelectedDate(task.dueDate);
    const currentMonday = getWeekDates(new Date())[0];
    const taskMonday = getWeekDates(new Date(`${task.dueDate}T00:00:00`))[0];
    setWeekOffset(Math.round((taskMonday.getTime() - currentMonday.getTime()) / (7 * 24 * 60 * 60 * 1000)));
  }

  const selectedDateLabel = new Date(`${selectedDate}T00:00:00`).toLocaleDateString(undefined, {
    weekday: "long", month: "long", day: "numeric",
  });

  return (
    <div className="screen-page planner-page">
      <div className="page-intro">
        <div><span className="eyebrow">A GENTLE PLAN FOR WHAT MATTERS</span><h1>Your planner<span className="title-period">.</span></h1><p>Give each task a day, a little space, and a next step.</p></div>
        <span className="page-intro-chip"><CalendarDays size={14} /> WEEKLY PLAN</span>
      </div>
      <section className="planner-calendar card">
        <div className="planner-calendar-head">
          <div><span className="eyebrow">YOUR WEEK, AT A GLANCE</span><h2>{weekLabel}</h2></div>
          <div className="planner-week-actions">
            <button type="button" className="icon-link" onClick={() => changeWeek(-1)} aria-label="Previous week"><ArrowLeft size={16} /></button>
            <button type="button" className="planner-today-button" onClick={() => { setWeekOffset(0); setSelectedDate(todayKey); }}>Today</button>
            <button type="button" className="icon-link" onClick={() => changeWeek(1)} aria-label="Next week"><ArrowRight size={16} /></button>
          </div>
        </div>
        <div className="planner-week-grid" role="group" aria-label="Choose a day">
          {dates.map((date) => {
            const key = dateKey(date);
            const count = tasks.filter((task) => task.dueDate === key).length;
            return (
              <button type="button" key={key} className={`planner-day ${key === selectedDate ? "selected" : ""} ${key === todayKey ? "is-today" : ""}`} onClick={() => setSelectedDate(key)} aria-pressed={key === selectedDate}>
                <span>{date.toLocaleDateString(undefined, { weekday: "short" })}</span>
                <strong>{date.getDate()}</strong>
                <small>{count === 1 ? "1 task" : `${count} tasks`}</small>
                {key === todayKey && <i aria-label="Today" />}
              </button>
            );
          })}
        </div>
        <div className="planner-week-summary"><span><CheckCircle2 size={14} /> {tasks.filter((task) => task.dueDate >= dateKey(dates[0]) && task.dueDate <= dateKey(dates[6]) && !task.completed).length} open tasks this week</span><span>Reminders work while the app is open; browser alerts require permission.</span></div>
      </section>
      <section className="planner-day-panel card">
        <div className="planner-selected-day">
          <div><span className="eyebrow">SELECTED DAY</span><h2>{selectedDateLabel}</h2><p>{dayTasks.length ? `${dayTasks.length} ${dayTasks.length === 1 ? "task" : "tasks"} planned` : "A clear day is a good plan, too."}</p></div>
          <AddTaskButton onClick={() => setEditor({ dueDate: selectedDate })}>Add task</AddTaskButton>
        </div>
        {groupedTasks.map((section) => <TaskSection key={section.id} {...section} sessions={sessions} onToggle={onToggleTask} onEdit={editTask} onDelete={deleteTask} onStartFocus={onStartFocus} />)}
      </section>
      {editor && <TaskEditor task={editor.id ? editor : null} initialDate={editor.dueDate || selectedDate} onClose={() => setEditor(null)} onSave={saveTask} />}
    </div>
  );
}
