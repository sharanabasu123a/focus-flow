import { ArrowRight, BellOff, Check, Clock3, Focus, LockKeyhole, ShieldCheck, Smartphone, Sparkles } from "lucide-react";

const apps = [
  { name: "Instagram", mark: "ig", tone: "instagram", category: "Social" },
  { name: "TikTok", mark: "♪", tone: "tiktok", category: "Social" },
  { name: "YouTube", mark: "▶", tone: "youtube", category: "Video" },
  { name: "Discord", mark: "◉", tone: "discord", category: "Community" },
  { name: "Reddit", mark: "r", tone: "reddit", category: "Community" },
  { name: "X", mark: "𝕏", tone: "xapp", category: "Social" },
  { name: "Twitch", mark: "▣", tone: "twitch", category: "Video" },
  { name: "WhatsApp", mark: "◔", tone: "whatsapp", category: "Messages" },
];

const focusRules = [
  { id: "silenceNotifications", title: "Quiet notifications", description: "Keep non-essential alerts out of your way.", icon: BellOff, color: "green" },
  { id: "pauseSocialApps", title: "Make social apps harder to reach", description: "Add an extra moment before opening a selected app.", icon: LockKeyhole, color: "orange" },
  { id: "mindfulBreaks", title: "Take mindful breaks", description: "Use breaks to reset instead of scrolling.", icon: Clock3, color: "violet" },
];

export default function Distractions({ selectedApps, rules, onToggleApp, onToggleRule, onToast }) {
  return (
    <div className="screen-page">
      <div className="page-intro"><div><span className="eyebrow">MAKE SPACE FOR WHAT MATTERS</span><h1>Gentle boundaries<span className="title-period">.</span></h1><p>Choose what tends to pull you away, then build a plan that feels kind — not restrictive.</p></div><span className="page-intro-chip"><ShieldCheck size={14} /> YOUR FOCUS PLAN</span></div>
      <section className="distraction-banner card"><div className="distraction-banner-icon"><Smartphone size={19} /></div><div><span className="eyebrow">AWARENESS BEFORE WILLPOWER</span><h2>Which apps steal your attention?</h2><p>Select the ones you want to be more intentional about. This is your plan, not a blocker.</p></div><span className="selected-count">{selectedApps.length} <small>SELECTED</small></span></section>
      <div className="app-selection-grid">{apps.map((app) => { const selected = selectedApps.includes(app.name); return <button key={app.name} className={`app-select-card card ${selected ? "app-selected" : ""}`} onClick={() => { onToggleApp(app.name); onToast(selected ? `${app.name} removed from your focus plan` : `${app.name} added to your focus plan`); }} aria-pressed={selected}><span className={`app-brand-icon ${app.tone}`}>{app.mark}</span><span className="app-select-copy"><strong>{app.name}</strong><small>{app.category}</small></span><span className={`app-select-check ${selected ? "checked" : ""}`}>{selected && <Check size={13} />}</span></button>; })}</div>
      <section className="card focus-rules-card">
        <div className="section-title-row"><div><span className="eyebrow">BUILD YOUR OWN GUARDRAILS</span><h2>Focus rules</h2><p>Small cues that make it easier to follow through.</p></div><span className="rules-mark"><Focus size={17} /></span></div>
        <div className="focus-rule-list">{focusRules.map(({ id, title, description, icon: Icon, color }) => <div className="focus-rule-row" key={id}><span className={`rule-icon ${color}`}><Icon size={16} /></span><div className="focus-rule-copy"><strong>{title}</strong><small>{description}</small></div><button className={`switch ${rules[id] ? "on" : ""}`} onClick={() => onToggleRule(id)} role="switch" aria-checked={Boolean(rules[id])} aria-label={`${title}: ${rules[id] ? "on" : "off"}`}><i /></button></div>)}</div>
      </section>
      <div className="boundary-note"><Sparkles size={16} /><p><strong>A note about app blocking:</strong> Your selections and rules are saved in this browser. Websites can’t pause other apps by themselves — that would need a separate mobile app or browser extension.</p><span>Just so you know</span></div>
      <button className="text-button distraction-next" onClick={() => onToast(`${selectedApps.length} apps are in your focus plan`)}>Save my focus plan <ArrowRight size={15} /></button>
    </div>
  );
}
