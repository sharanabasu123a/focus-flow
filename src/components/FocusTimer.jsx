import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { BellRing, Check, Coffee, Pause, Play, RotateCcw, Sparkles, Timer } from "lucide-react";
import { getFocusTimerStorageKey } from "../lib/focusTimerState";

const modes = [
  { id: "focus", label: "Focus", minutes: 25, icon: Timer },
  { id: "short", label: "Short break", minutes: 5, icon: Coffee },
  { id: "long", label: "Long break", minutes: 15, icon: Coffee },
];

let sharedAudioContext;

function unlockChime() {
  try {
    if (!window.AudioContext) {
      console.error("This browser does not support focus timer sounds.");
      return null;
    }
    if (!sharedAudioContext) sharedAudioContext = new window.AudioContext();
    if (sharedAudioContext.state === "suspended") {
      sharedAudioContext.resume().catch((error) => console.error("Could not resume focus timer sound.", error));
    }
    return sharedAudioContext;
  } catch (error) {
    console.error("Could not initialize focus timer sound.", error);
    return null;
  }
}

function readTimerState(preferredMinutes, storageKey) {
  try {
    const saved = window.sessionStorage.getItem(storageKey);
    if (!saved) return null;
    const timer = JSON.parse(saved);
    if (!modes.some((item) => item.id === timer.mode) || !Number.isFinite(timer.duration)) return null;
    return {
      ...timer,
      remaining: timer.running ? Math.max(0, Math.ceil((timer.deadline - Date.now()) / 1000)) : timer.remaining,
      duration: timer.mode === "focus" ? timer.duration : modes.find((item) => item.id === timer.mode).minutes,
    };
  } catch (error) {
    console.error("Could not restore the focus timer.", error);
    return null;
  }
}

function playChime() {
  try {
    const context = sharedAudioContext || unlockChime();
    if (!context) return;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(660, context.currentTime);
    oscillator.frequency.setValueAtTime(880, context.currentTime + 0.16);
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.12, context.currentTime + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.5);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.52);
  } catch (error) {
    console.error("Could not play the focus completion sound.", error);
  }
}

export default function FocusTimer({ preferredMinutes = 25, sound = true, onComplete, compact = false, task = null, timerOwner = "anonymous" }) {
  const storageKey = getFocusTimerStorageKey(timerOwner);
  const [savedState] = useState(() => readTimerState(preferredMinutes, storageKey));
  const [mode, setMode] = useState(savedState?.mode || "focus");
  const [duration, setDuration] = useState(savedState?.duration || preferredMinutes);
  const [remaining, setRemaining] = useState(savedState?.remaining ?? preferredMinutes * 60);
  const [running, setRunning] = useState(savedState?.running ?? false);
  const [finished, setFinished] = useState(savedState?.finished ?? false);
  const [activeTask, setActiveTask] = useState(() => savedState?.running ? savedState.task || null : task);
  const [timerRunId, setTimerRunId] = useState(savedState?.runId || (savedState?.running ? crypto.randomUUID() : ""));
  const [celebrationDismissed, setCelebrationDismissed] = useState(false);
  const endTime = useRef(savedState?.deadline || 0);
  const completionSent = useRef(false);
  const activeMode = modes.find((item) => item.id === mode);
  const progress = 1 - remaining / (duration * 60);
  const circumference = 2 * Math.PI * 112;
  const minutes = String(Math.floor(remaining / 60)).padStart(2, "0");
  const seconds = String(remaining % 60).padStart(2, "0");

  useEffect(() => {
    if (!running) setActiveTask(task || null);
  }, [task, running]);

  useEffect(() => {
    if (!running) return undefined;
    const tick = () => setRemaining(Math.max(0, Math.ceil((endTime.current - Date.now()) / 1000)));
    tick();
    const interval = window.setInterval(tick, 250);
    return () => window.clearInterval(interval);
  }, [running]);

  useEffect(() => {
    if (!running || remaining !== 0 || completionSent.current) return;
    completionSent.current = true;
    setRunning(false);
    setFinished(true);
    if (sound) playChime();
    onComplete(mode, duration, activeTask, timerRunId);
  }, [remaining, running, mode, duration, sound, onComplete, activeTask, timerRunId]);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(storageKey, JSON.stringify({
        mode, duration, remaining, running, finished, runId: timerRunId,
        task: activeTask ? { id: activeTask.id, title: activeTask.title } : null,
        deadline: running ? endTime.current : 0,
      }));
    } catch (error) {
      console.error("Could not save the focus timer state.", error);
    }
  }, [mode, duration, remaining, running, finished, storageKey, timerRunId, activeTask]);

  function changeMode(nextMode) {
    const next = modes.find((item) => item.id === nextMode);
    setMode(next.id);
    setDuration(next.minutes);
    setRemaining(next.minutes * 60);
    setRunning(false);
    setFinished(false);
    setCelebrationDismissed(false);
    setTimerRunId("");
    completionSent.current = false;
  }

  function reset() {
    setRunning(false);
    setFinished(false);
    setRemaining(duration * 60);
    setCelebrationDismissed(false);
    setTimerRunId("");
    completionSent.current = false;
  }

  function adjustDuration(value) {
    setRunning(false);
    setFinished(false);
    setDuration(value);
    setRemaining(value * 60);
    setCelebrationDismissed(false);
    setTimerRunId("");
    completionSent.current = false;
  }

  function toggleTimer() {
    if (running) {
      setRemaining(Math.max(0, Math.ceil((endTime.current - Date.now()) / 1000)));
      setRunning(false);
      return;
    }
    if (finished) {
      setRemaining(duration * 60);
      setFinished(false);
      setCelebrationDismissed(false);
      completionSent.current = false;
    }
    if (finished || !timerRunId) setTimerRunId(crypto.randomUUID());
    if (sound) unlockChime();
    endTime.current = Date.now() + (finished ? duration * 60 : remaining) * 1000;
    setRunning(true);
  }

  return (
    <section className={`timer-card card ${compact ? "timer-card-compact" : ""}`}>
      <div className="timer-card-head"><div><span className="eyebrow">YOUR FOCUS ROOM</span><h2>{mode === "focus" ? "One thing at a time." : "Take a mindful pause."}</h2>{activeTask && <div className="timer-task-context"><span>FOCUSING ON</span><strong>{activeTask.title}</strong></div>}</div><span className={`timer-status ${running ? "is-live" : ""}`}><i />{running ? "IN SESSION" : finished ? "COMPLETE" : "READY WHEN YOU ARE"}</span></div>
      <div className="timer-content">
        <div className="timer-modes">
          {modes.map(({ id, label, icon: Icon }) => <button key={id} className={mode === id ? "active" : ""} onClick={() => changeMode(id)} disabled={running}><Icon size={15} />{label}</button>)}
        </div>
        <div className="timer-face-wrap">
          <div className={`timer-glow ${running ? "glow-active" : ""}`} />
          <svg className="timer-svg" viewBox="0 0 250 250" aria-label={`${minutes} minutes ${seconds} seconds remaining`}>
            <circle className="timer-track" cx="125" cy="125" r="112" />
            <motion.circle className="timer-progress" cx="125" cy="125" r="112" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - progress)} initial={false} animate={{ strokeDashoffset: circumference * (1 - progress) }} />
            <circle className="timer-progress-glow" cx="125" cy="125" r="112" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - progress)} />
          </svg>
          <div className="timer-digits"><span>{minutes}<i>:</i>{seconds}</span><small>{finished ? "Beautiful work" : activeMode.label.toUpperCase()}</small></div>
          <span className="timer-orbit-dot" />
        </div>
        {mode === "focus" && !running && <div className="duration-pick"><span>SESSION LENGTH</span>{[15, 25, 45, 60].map((value) => <button key={value} className={duration === value ? "selected" : ""} onClick={() => adjustDuration(value)}>{value}m</button>)}</div>}
        <div className="timer-controls">
          <button className="timer-reset" onClick={reset} aria-label="Reset timer"><RotateCcw size={17} /></button>
          <button className="timer-start" onClick={toggleTimer}><span>{running ? <Pause size={17} fill="currentColor" /> : finished ? <Check size={18} /> : <Play size={16} fill="currentColor" />}</span>{running ? "Pause session" : finished ? "Start another" : "Start focusing"}</button>
          <span className="timer-sound"><BellRing size={14} /> {sound ? "Sound on" : "Sound off"}</span>
        </div>
      </div>
      {finished && mode === "focus" && !celebrationDismissed && <motion.div className="session-celebration" initial={{ opacity: 0, scale: .94 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: .22 }}><div className="celebration-confetti" aria-hidden="true">{Array.from({ length: 10 }, (_, index) => <i key={index} style={{ "--confetti-index": index }} />)}</div><span className="celebration-icon"><Sparkles size={21} /></span><span className="eyebrow">YOU SHOWED UP</span><h3>That was a real win.</h3><p>One focused session, just for you. Take a breath and enjoy that feeling.</p><button className="button-primary" onClick={() => changeMode("short")}>Take a 5-minute break <Coffee size={15} /></button><button className="celebration-dismiss" onClick={() => setCelebrationDismissed(true)}>Back to my focus room</button></motion.div>}
      <div className="timer-footer"><span><Sparkles size={14} /> Every focused minute is a win.</span><span>Find your pace. Forget the rest.</span></div>
    </section>
  );
}
