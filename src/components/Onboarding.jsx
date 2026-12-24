import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Check, Sparkles } from "lucide-react";

const steps = [
  {
    title: "What are you working toward?",
    subtitle: "We’ll shape your flow around what matters most.",
    key: "goal",
    options: ["Get better grades", "Build a consistent study habit", "Finish a big project", "Feel less overwhelmed"],
  },
  {
    title: "How much time do you study?",
    subtitle: "A starting point, not a rule. You can change this anytime.",
    key: "dailyHours",
    options: ["Under 1 hour", "1–2 hours", "2–3 hours", "4+ hours"],
  },
  {
    title: "What pulls you out of focus?",
    subtitle: "Knowing your patterns helps us build better boundaries.",
    key: "distraction",
    options: ["Social media", "Messages & notifications", "Procrastination", "Too many things at once"],
  },
  {
    title: "Which apps distract you most?",
    subtitle: "Choose a few. We’ll use them to personalize your focus plan.",
    key: "apps",
    multi: true,
    options: ["Instagram", "TikTok", "YouTube", "Discord", "Reddit", "X", "Twitch", "WhatsApp"],
  },
  {
    title: "Pick your focus rhythm",
    subtitle: "A short, repeatable session is a great place to start.",
    key: "focusMinutes",
    options: ["15 minutes", "25 minutes", "45 minutes", "60 minutes"],
    values: [15, 25, 45, 60],
  },
];

export default function Onboarding({ onFinish, onBack, initialName }) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState({
    name: initialName || "",
    goal: "",
    dailyHours: "",
    distraction: "",
    apps: [],
    focusMinutes: 25,
  });
  const question = steps[step];
  const isReady = step === steps.length || (step === 0 ? answers.goal : question.multi ? answers.apps.length > 0 : Boolean(answers[question.key]));

  function choose(option, index) {
    if (question.multi) {
      setAnswers((current) => ({
        ...current,
        apps: current.apps.includes(option) ? current.apps.filter((app) => app !== option) : [...current.apps, option],
      }));
      return;
    }
    setAnswers((current) => ({
      ...current,
      [question.key]: question.values ? question.values[index] : option,
    }));
  }

  function next() {
    if (!isReady) return;
    if (step < steps.length) setStep((current) => current + 1);
    else onFinish(answers);
  }

  return (
    <main className="onboarding-screen">
      <header className="onboarding-top">
        <button className="wordmark" onClick={onBack} aria-label="Back to welcome"><span className="brand-symbol">F</span> focus<span>flow</span></button>
        <span className="setup-label"><Sparkles size={14} /> YOUR PERSONAL FLOW</span>
      </header>
      <div className="onboarding-layout">
        <aside className="onboarding-aside">
          <div className="mascot-wrap" aria-hidden="true">
            <div className="mascot-aura" />
            <motion.div className="coach-mascot" animate={{ y: [0, -9, 0], rotate: [-2, 2, -2] }} transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}>
              <span className="mascot-antenna" /><span className="mascot-eye eye-left" /><span className="mascot-eye eye-right" /><span className="mascot-smile" /><span className="mascot-body" />
            </motion.div>
            <span className="mascot-spark spark-one">✦</span><span className="mascot-spark spark-two">✧</span>
          </div>
          <span className="kicker">YOUR LITTLE FOCUS FRIEND</span>
          <h1>Small steps.<br /><span>Big momentum.</span></h1>
          <p>Let’s get to know you. I’ll build a study rhythm that feels like yours.</p>
          <div className="privacy-note"><span className="privacy-dot" /> Your answers stay on this device</div>
        </aside>
        <section className="onboarding-card">
          <div className="step-top"><span>GETTING TO KNOW YOU</span><span>{Math.min(step + 1, steps.length)} <i>/ {steps.length}</i></span></div>
          <div className="step-track"><i style={{ width: `${(Math.min(step, steps.length) / steps.length) * 100}%` }} /></div>
          <AnimatePresence mode="wait">
            {step < steps.length ? (
              <motion.div key={step} className="question-content" initial={{ opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -18 }} transition={{ duration: 0.22 }}>
                {step === 0 && <label className="name-field">WHAT SHOULD WE CALL YOU?<input value={answers.name} onChange={(event) => setAnswers((current) => ({ ...current, name: event.target.value }))} placeholder="Your name" maxLength={32} /></label>}
                <h2>{question.title}</h2><p>{question.subtitle}</p>
                <div className={`answer-grid ${question.multi ? "multi" : ""}`}>
                  {question.options.map((option, index) => {
                    const selected = question.multi ? answers.apps.includes(option) : question.values ? answers.focusMinutes === question.values[index] : answers[question.key] === option;
                    return <button className={`answer-option ${selected ? "selected" : ""}`} key={option} onClick={() => choose(option, index)}><span>{option}</span>{selected && <Check size={17} />}</button>;
                  })}
                </div>
                {question.multi && <span className="selection-hint">{answers.apps.length} selected</span>}
              </motion.div>
            ) : (
              <motion.div key="recommendation" className="recommendation-content" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }}>
                <span className="recommendation-icon"><Sparkles size={22} /></span>
                <span className="kicker">MADE FOR YOU</span>
                <h2>Your flow is taking shape{answers.name ? `, ${answers.name}` : ""}.</h2>
                <p>Start with {answers.focusMinutes}-minute focus blocks, keep your phone distractions in check, and aim for one intentional study session today.</p>
                <div className="recommendation-stats"><div><strong>{answers.focusMinutes}m</strong><span>focus rhythm</span></div><div><strong>{answers.dailyHours || "Your pace"}</strong><span>your study time</span></div><div><strong>{answers.apps.length || "A few"}</strong><span>apps to watch</span></div></div>
                <div className="recommendation-note">A good plan should fit your life — you can adjust it whenever you like.</div>
              </motion.div>
            )}
          </AnimatePresence>
          <footer className="onboarding-actions">
            <button className="button-quiet" onClick={() => step === 0 ? onBack() : setStep((current) => current - 1)}><ArrowLeft size={16} /> Back</button>
            <button className="button-primary" disabled={!isReady} onClick={next}>{step === steps.length ? "Open my dashboard" : "Continue"} <ArrowRight size={16} /></button>
          </footer>
        </section>
      </div>
    </main>
  );
}
