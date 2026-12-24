import { motion } from "framer-motion";
import { ArrowRight, Award, Check, Flame, Gift, LockKeyhole, Sparkles, Star, Zap } from "lucide-react";
import { getStreak } from "../data";

const achievements = [
  { id: "first-focus", title: "First things first", description: "Complete your first focus session.", icon: Sparkles, tone: "green", unlocked: ({ sessions }) => sessions.some((session) => session.type === "focus") },
  { id: "task-tamer", title: "Task tamer", description: "Finish 3 tasks from your list.", icon: Check, tone: "orange", unlocked: ({ tasks }) => tasks.filter((task) => task.done).length >= 3 },
  { id: "steady-days", title: "Steady as you go", description: "Build a 3-day focus streak.", icon: Flame, tone: "red", unlocked: ({ sessions }) => getStreak(sessions) >= 3 },
  { id: "deep-work", title: "Deep work, soft pace", description: "Collect 5 hours of focus time.", icon: Award, tone: "violet", unlocked: ({ sessions }) => sessions.filter((session) => session.type === "focus").reduce((sum, session) => sum + session.durationMinutes, 0) >= 300 },
];

export default function Rewards({ xp, sessions, tasks, claimedRewards, onClaim, onToast }) {
  const level = Math.floor(xp / 500) + 1;
  const nextLevelXp = level * 500;
  const progress = xp % 500 / 500 * 100;
  const context = { sessions, tasks };
  const unlocked = achievements.filter((item) => item.unlocked(context)).length;
  return (
    <div className="screen-page rewards-page">
      <div className="page-intro"><div><span className="eyebrow">CELEBRATE THE LITTLE WINS</span><h1>Your good things<span className="title-period">.</span></h1><p>Rewards that come from showing up — at your own pace.</p></div><span className="page-intro-chip"><Gift size={14} /> {unlocked} OF {achievements.length} UNLOCKED</span></div>
      <section className="card xp-hero">
        <div className="xp-hero-copy"><span className="eyebrow">YOUR MOMENTUM, MADE VISIBLE</span><h2>Level {level}<span> explorer</span></h2><p>Every focus session and finished task adds to your flow points.</p><div className="xp-progress-label"><span>LEVEL {level} <i>TO LEVEL {level + 1}</i></span><strong>{xp} <small>/ {nextLevelXp} XP</small></strong></div><div className="xp-progress-track"><i style={{ width: `${progress}%` }} /></div><small className="xp-hint">{nextLevelXp - xp} more points until your next level. You’ve got this.</small></div>
        <div className="xp-gift-visual"><div className="gift-glow" /><motion.div className="gift-box" animate={{ y: [0, -6, 0], rotate: [-1, 1, -1] }} transition={{ duration: 4, repeat: Infinity }}><div className="gift-lid"><i /></div><div className="gift-body"><i /></div><span className="gift-bow bow-left" /><span className="gift-bow bow-right" /></motion.div><span className="gift-spark spark-left">✧</span><span className="gift-spark spark-top">✦</span><span className="gift-spark spark-right">·</span><div className="gift-caption"><Star size={13} /> YOUR NEXT LITTLE SURPRISE</div></div>
      </section>
      <div className="section-title-row rewards-section-title"><div><span className="eyebrow">MILESTONES THAT MATTER</span><h2>Achievements <span className="count-pill">{unlocked}/{achievements.length}</span></h2></div><span className="muted-side-text">No rush. Every badge has its own story.</span></div>
      <section className="achievement-grid">{achievements.map(({ id, title, description, icon: Icon, tone }) => { const isUnlocked = achievements.find((item) => item.id === id).unlocked(context); const claimed = claimedRewards.includes(id); return <motion.article key={id} className={`card achievement-card ${isUnlocked ? `achievement-${tone}` : "achievement-locked"}`} whileHover={{ y: -3 }}><span className={`achievement-icon ${tone}`}>{isUnlocked ? <Icon size={20} /> : <LockKeyhole size={18} />}</span><span className={`achievement-status ${isUnlocked ? "available" : ""}`}>{claimed ? "COLLECTED" : isUnlocked ? "UNLOCKED" : "IN PROGRESS"}</span><h3>{title}</h3><p>{description}</p>{isUnlocked ? <button className={`claim-button ${claimed ? "claimed" : ""}`} onClick={() => claimed ? onToast("This little win is already yours ✦") : onClaim(id)}>{claimed ? <><Check size={14} /> In your collection</> : <>Collect your badge <ArrowRight size={14} /></>}</button> : <div className="achievement-progress"><span>Keep going to unlock</span><span><LockKeyhole size={12} /> A little more</span></div>}</motion.article>; })}</section>
      <section className="reward-footnote"><Zap size={15} /><span>XP is a gentle way to notice your progress. It’s not a measure of your worth, and there’s no leaderboard here.</span></section>
    </div>
  );
}
