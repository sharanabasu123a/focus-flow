import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, CheckCircle2, Coffee, Focus, Sparkles } from "lucide-react";
import FocusTimer from "../components/FocusTimer";

export default function FocusPage({ profile, sessions, sound, task, timerOwner, onComplete, onNavigate }) {
  const [showTip, setShowTip] = useState(true);
  const completedFocus = sessions.filter((session) => session.type === "focus").length;
  return (
    <div className="screen-page focus-page">
      <div className="page-intro"><div><span className="eyebrow">A LITTLE SPACE JUST FOR YOU</span><h1>Focus room<span className="title-period">.</span></h1><p>Give one thing your full attention. The rest can wait.</p></div><div className="page-intro-chip"><span className="live-dot" /> SESSION {String(completedFocus + 1).padStart(2, "0")}</div></div>
      <FocusTimer preferredMinutes={profile.focusMinutes} sound={sound} task={task} timerOwner={timerOwner} onComplete={onComplete} />
      <div className="focus-lower-grid">
        <section className="card focus-guidance"><span className="guide-icon"><Focus size={17} /></span><div><span className="eyebrow">A GENTLE REMINDER</span><h3>One tab. One task. One moment.</h3><p>You don’t need to feel ready. Just begin, and let the momentum find you.</p></div><span className="guide-decoration">✳</span></section>
        <section className="card break-card"><span className="break-icon"><Coffee size={17} /></span><div><span className="eyebrow">BETWEEN SESSIONS</span><h3>Rest is part of the work.</h3><p>Short break: 5 min <i>·</i> Long break: 15 min</p></div><button className="icon-link" onClick={() => setShowTip(!showTip)} aria-label="Toggle mindful break tip"><ArrowRight size={16} /></button></section>
      </div>
      {showTip && <motion.div className="focus-tip" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}><Sparkles size={15} /><span>Between sessions, look away from your screen and let your mind wander for a moment.</span><button onClick={() => setShowTip(false)} aria-label="Dismiss tip">Got it</button></motion.div>}
      <section className="focus-session-footer"><div><CheckCircle2 size={16} /><span>Your sessions are saved privately on this device.</span></div><button onClick={() => onNavigate("analytics")}>See your progress <ArrowRight size={14} /></button></section>
    </div>
  );
}
