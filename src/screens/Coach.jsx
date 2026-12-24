import { useState } from "react";
import { motion } from "framer-motion";
import { AlertCircle, ArrowUp, Bot, CalendarClock, Clock3, Heart, Lightbulb, LoaderCircle, Sparkles, WandSparkles } from "lucide-react";
import { formatMinutes } from "../data";

const suggestions = [
  { label: "Plan my study day", icon: CalendarClock },
  { label: "Help me focus", icon: Lightbulb },
  { label: "I feel overwhelmed", icon: Heart },
];

function makeReply(message, { focusMinutes, dailyGoalMinutes, goal, tasks, sessions }) {
  const prompt = message.toLowerCase();
  const openTasks = tasks.filter((task) => !task.done).length;
  const totalMinutes = sessions.filter((session) => session.type === "focus").reduce((sum, session) => sum + session.durationMinutes, 0);
  if (prompt.includes("overwhelm") || prompt.includes("stress") || prompt.includes("too much")) {
    return `First, take one slow breath. You don't need to solve everything right now. You have ${openTasks} open ${openTasks === 1 ? "task" : "tasks"} — choose the one that would make tomorrow feel a little easier, and give it just ${focusMinutes} minutes. Starting is enough.`;
  }
  if (prompt.includes("plan") || prompt.includes("schedule") || prompt.includes("day")) {
    return `Here’s a gentle plan: pick one priority from your list, do a ${focusMinutes}-minute focus session, then take a 5-minute stretch break. Repeat once if it feels good. Aim for ${formatMinutes(dailyGoalMinutes)} total today, but treat that as a guide — not a grade.`;
  }
  if (prompt.includes("focus") || prompt.includes("distract")) {
    return `Try making the next step almost too small to fail: write down one thing you want to finish, move your phone out of reach, and start a ${focusMinutes}-minute timer. You've already logged ${formatMinutes(totalMinutes)} of focus. You know how to come back to it.`;
  }
  if (prompt.includes("motivat") || prompt.includes("tip") || prompt.includes("help")) {
    return `You’re working toward ${goal.toLowerCase()}, and the fact that you’re here is already a small act of follow-through. My tip: decide what “done for now” looks like before your next session. Clarity makes it easier to begin.`;
  }
  return `I hear you. A useful next move might be to choose one of your ${openTasks} open tasks and give it a small, focused start. What feels like the kindest first step you could take?`;
}

export default function Coach({ profile, tasks, sessions, context, isLiveCoach, getAiReply, onToast }) {
  const name = profile.name?.trim().split(/\s+/)[0] || "friend";
  const [messages, setMessages] = useState([{ role: "assistant", text: `Hey ${name} ✦ I’m here to help you find your next small step. We can make a gentle plan, talk through a distraction, or just figure out what feels manageable.` }]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [requestError, setRequestError] = useState("");

  async function send(text = draft) {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    setMessages((current) => [...current, { role: "user", text: trimmed }]);
    setDraft("");
    setRequestError("");
    if (!isLiveCoach) {
      const response = makeReply(trimmed, { ...profile, tasks, sessions });
      setMessages((current) => [...current, { role: "assistant", text: response }]);
      onToast("A fresh thought from your Flow Coach");
      return;
    }
    setBusy(true);
    try {
      const response = await getAiReply(trimmed, context);
      setMessages((current) => [...current, { role: "assistant", text: response }]);
      onToast("A fresh thought from your Flow Coach");
    } catch (error) {
      setRequestError(error.message || "The Flow Coach couldn’t respond. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="screen-page coach-page">
      <div className="page-intro"><div><span className="eyebrow">A FRIENDLY VOICE IN YOUR CORNER</span><h1>Flow coach<span className="title-period">.</span></h1><p>Ideas, encouragement, and a little help finding your next step.</p></div><span className="page-intro-chip coach-online"><i /> {isLiveCoach ? "AI COACH CONNECTED" : "HERE WITH YOU"}</span></div>
      <div className="coach-layout">
        <section className="card chat-card">
          <div className="chat-header"><div className="coach-avatar"><Bot size={19} /><span /></div><div><strong>Your Flow Coach</strong><small><i /> {isLiveCoach ? "AI-powered, using your study summary" : "Here when you need a nudge"}</small></div><span className="chat-local-tag"><Sparkles size={13} /> {isLiveCoach ? "LIVE AI" : "PERSONALIZED"}</span></div>
          <div className="chat-messages">
            {messages.map((message, index) => <motion.div key={`${index}-${message.role}`} className={`chat-message ${message.role === "user" ? "from-user" : "from-coach"}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}><span className="message-avatar">{message.role === "assistant" ? <Bot size={15} /> : (profile.name || "A").slice(0, 1).toUpperCase()}</span><div><small>{message.role === "assistant" ? "FLOW COACH" : "YOU"}</small><p>{message.text}</p></div></motion.div>)}
            {busy && <div className="coach-thinking"><LoaderCircle size={15} className="status-spin" /> Your coach is thinking…</div>}
          </div>
          {requestError && <p className="coach-request-error"><AlertCircle size={13} />{requestError}</p>}
          {messages.length === 1 && <div className="chat-suggestions">{suggestions.map(({ label, icon: Icon }) => <button key={label} disabled={busy} onClick={() => send(label)}><Icon size={14} />{label}</button>)}</div>}
          <form className="chat-input-row" onSubmit={(event) => { event.preventDefault(); void send(); }}><input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="What’s on your mind?" aria-label="Message Flow Coach" /><button disabled={!draft.trim() || busy} type="submit" aria-label="Send message">{busy ? <LoaderCircle size={17} className="status-spin" /> : <ArrowUp size={18} />}</button></form>
          <p className="chat-disclaimer"><WandSparkles size={12} /> {isLiveCoach ? "Your message, goal, and anonymous activity totals are sent to OpenAI. Task names and email are not." : "Friendly sample replies run locally. Sign in to your configured account for the live AI coach."}</p>
        </section>
        <aside className="coach-aside">
          <section className="card coach-profile-card"><div className="coach-orbit"><div><Bot size={28} /></div><span>✦</span><i>·</i></div><span className="eyebrow">YOUR STUDY SIDEKICK</span><h2>A little clarity<br />goes a long way.</h2><p>{isLiveCoach ? "Your message, goal, and anonymous activity totals go to OpenAI for suggestions. Your account email and task names stay private." : "Your coach uses your study goal and activity on this device to personalize sample replies."}</p></section>
          <section className="card coach-today-card"><span className="eyebrow">YOUR FLOW RIGHT NOW</span><div className="coach-context-row"><Clock3 size={15} /><span>Focus goal</span><strong>{formatMinutes(profile.dailyGoalMinutes)}</strong></div><div className="coach-context-row"><Lightbulb size={15} /><span>Study rhythm</span><strong>{profile.focusMinutes} min</strong></div><div className="coach-context-row"><Heart size={15} /><span>Main goal</span><strong>{profile.goal}</strong></div><small className="coach-context-note">{isLiveCoach ? "Only these high-level details are sent for AI suggestions." : "These details stay on your device."}</small></section>
        </aside>
      </div>
    </div>
  );
}
