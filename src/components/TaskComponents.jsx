import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  Bell, CalendarDays, Check, Clock3, Pencil, Play, Plus, Trash2, X,
} from "lucide-react";
import { getTaskStatus } from "../data";

const reminderChoices = [5, 10, 15, 30, 60];

export function TaskEditor({ task, initialDate, onClose, onSave }) {
  const [draft, setDraft] = useState(() => ({
    title: task?.title || "",
    description: task?.description || "",
    dueDate: task?.dueDate || initialDate,
    dueTime: task?.dueTime || "",
    priority: task?.priority || "medium",
    reminderEnabled: task?.reminderEnabled || false,
    reminderMinutesBefore: task?.reminderMinutesBefore || 10,
  }));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  function update(field, value) {
    setDraft((current) => ({ ...current, [field]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    if (!draft.title.trim()) {
      setError("Add a task title before saving.");
      return;
    }
    if (draft.reminderEnabled && !draft.dueTime) {
      setError("Choose a due time to set a reminder.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await onSave({ ...task, ...draft, title: draft.title.trim() });
      onClose();
    } catch (saveError) {
      setError(saveError.message || "Could not save this task.");
    } finally {
      setBusy(false);
    }
  }

  return createPortal(
    <div className="task-editor-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="task-editor card" role="dialog" aria-modal="true" aria-labelledby="task-editor-title">
        <div className="task-editor-head">
          <div><span className="eyebrow">{task ? "MAKE A CHANGE" : "PLAN A LITTLE WIN"}</span><h2 id="task-editor-title">{task ? "Edit task" : "Add a task"}</h2></div>
          <button type="button" className="icon-link" onClick={onClose} aria-label="Close task form"><X size={17} /></button>
        </div>
        <form onSubmit={submit}>
          <label className="task-field"><span>TASK TITLE</span><input autoFocus maxLength={200} required value={draft.title} onChange={(event) => update("title", event.target.value)} placeholder="What would you like to work on?" /></label>
          <label className="task-field"><span>DESCRIPTION <small>OPTIONAL</small></span><textarea maxLength={2000} rows={3} value={draft.description} onChange={(event) => update("description", event.target.value)} placeholder="Add a few helpful details…" /></label>
          <div className="task-field-grid">
            <label className="task-field"><span>DUE DATE</span><input type="date" required value={draft.dueDate} onChange={(event) => update("dueDate", event.target.value)} /></label>
            <label className="task-field"><span>DUE TIME <small>OPTIONAL</small></span><input type="time" value={draft.dueTime} onChange={(event) => update("dueTime", event.target.value)} /></label>
            <label className="task-field"><span>PRIORITY</span><select value={draft.priority} onChange={(event) => update("priority", event.target.value)}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label>
          </div>
          <div className="task-reminder-editor">
            <label className="task-reminder-switch"><input type="checkbox" checked={draft.reminderEnabled} onChange={(event) => update("reminderEnabled", event.target.checked)} /><span><Bell size={15} /><strong>Remind me before this deadline</strong><small>In-app while FocusFlow is open; browser alerts need permission.</small></span></label>
            {draft.reminderEnabled && <label className="task-field reminder-select"><span>REMIND ME</span><select value={draft.reminderMinutesBefore} onChange={(event) => update("reminderMinutesBefore", Number(event.target.value))}>{reminderChoices.map((minutes) => <option value={minutes} key={minutes}>{minutes} minutes before</option>)}</select></label>}
          </div>
          {error && <p className="task-form-error" role="alert">{error}</p>}
          <div className="task-editor-actions"><button type="button" className="button-quiet" onClick={onClose}>Cancel</button><button className="button-primary" type="submit" disabled={busy}><Check size={15} />{busy ? "Saving…" : task ? "Save changes" : "Add task"}</button></div>
        </form>
      </section>
    </div>,
    document.body,
  );
}

export function TaskCard({ task, sessions, onToggle, onEdit, onDelete, onStartFocus }) {
  const taskSessions = sessions.filter((session) => session.type === "focus" && session.taskId === task.id);
  const focusMinutes = taskSessions.reduce((total, session) => total + session.durationMinutes, 0);
  const status = getTaskStatus(task);
  const dueLabel = new Date(`${task.dueDate}T00:00:00`).toLocaleDateString(undefined, {
    weekday: "short", month: "short", day: "numeric",
  });

  return (
    <article className={`planner-task-card ${task.completed ? "task-done" : ""} ${status === "overdue" ? "task-overdue" : ""}`}>
      <button type="button" className={`task-checkbox ${task.completed ? "checked" : ""}`} onClick={() => onToggle(task)} aria-label={`${task.completed ? "Reopen" : "Complete"} ${task.title}`}>
        {task.completed && <Check size={13} />}
      </button>
      <div className="planner-task-copy">
        <div className="planner-task-title-row"><strong>{task.title}</strong><span className={`priority-badge priority-${task.priority}`}>{task.priority}</span></div>
        {task.description && <p>{task.description}</p>}
        <div className="planner-task-meta">
          <span><CalendarDays size={13} />{dueLabel}</span>
          {task.dueTime && <span><Clock3 size={13} />{task.dueTime}</span>}
          {status === "overdue" && <span className="deadline-overdue">Overdue</span>}
          {status === "today" && !task.completed && <span className="deadline-today">Due today</span>}
          {task.reminderEnabled && <span title={`${task.reminderMinutesBefore} minutes before`}><Bell size={13} />{task.reminderMinutesBefore}m reminder</span>}
          {taskSessions.length > 0 && <span className="task-focus-stat">{taskSessions.length} focus · {focusMinutes}m</span>}
        </div>
      </div>
      <div className="planner-task-actions">
        {!task.completed && <button type="button" className="task-action-focus" onClick={() => onStartFocus(task)}><Play size={13} /> <span>Start Focus</span></button>}
        <button type="button" className="icon-link" onClick={() => onEdit(task)} aria-label={`Edit ${task.title}`}><Pencil size={14} /></button>
        <button type="button" className="icon-link task-delete-button" onClick={() => onDelete(task)} aria-label={`Delete ${task.title}`}><Trash2 size={14} /></button>
      </div>
    </article>
  );
}

export function TaskSection({ title, tasks, sessions, onToggle, onEdit, onDelete, onStartFocus, emptyText }) {
  return (
    <section className="planner-task-section">
      <div className="planner-section-heading"><h3>{title}</h3><span>{tasks.length}</span></div>
      {tasks.length
        ? <div className="planner-task-list">{tasks.map((task) => <TaskCard key={task.id} task={task} sessions={sessions} onToggle={onToggle} onEdit={onEdit} onDelete={onDelete} onStartFocus={onStartFocus} />)}</div>
        : <p className="planner-empty-inline">{emptyText}</p>}
    </section>
  );
}

export function AddTaskButton({ onClick, children = "Add task" }) {
  return <button type="button" className="button-primary planner-add-button" onClick={onClick}><Plus size={15} />{children}</button>;
}
