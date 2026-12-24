import { motion } from "framer-motion";
import { ArrowUpRight, Check, CirclePlay, Sparkles } from "lucide-react";

export default function Welcome({ onStart }) {
  return (
    <main className="welcome-screen">
      <div className="welcome-grid" />
      <div className="ambient-glow glow-welcome" />
      <header className="welcome-nav">
        <div className="wordmark"><span className="brand-symbol">F</span> focus<span>flow</span></div>
        <span className="welcome-badge"><span /> YOUR SPACE TO DO GREAT THINGS</span>
      </header>
      <section className="welcome-hero">
        <motion.div className="welcome-copy" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }}>
          <div className="hero-pill"><Sparkles size={14} /> A CALMER WAY TO GET THINGS DONE</div>
          <h1>Make room<br />for <span>deep focus.</span></h1>
          <p>A little structure. A lot more flow. Build a study rhythm that feels good — and watch the small wins add up.</p>
          <div className="welcome-actions">
            <button className="button-primary button-large" onClick={onStart}>Build my focus flow <ArrowUpRight size={18} /></button>
            <div className="welcome-proof"><div className="proof-avatars"><span>A</span><span>M</span><span>J</span></div><span>Made for your kind of momentum</span></div>
          </div>
        </motion.div>
        <motion.div className="welcome-visual" initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.9, delay: 0.12 }}>
          <div className="visual-orbit orbit-outer" /><div className="visual-orbit orbit-inner" />
          <motion.div className="visual-center" animate={{ y: [0, -8, 0] }} transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}>
            <div className="visual-ring"><div className="visual-ring-inner"><span>FOCUS</span><strong>25<span>m</span></strong><i>ONE THING AT A TIME</i></div></div>
          </motion.div>
          <motion.div className="float-card float-card-top" animate={{ y: [0, -7, 0] }} transition={{ duration: 4, repeat: Infinity }}><span className="float-card-icon green"><Check size={14} /></span><div><strong>One step at a time</strong><small>Progress is progress</small></div></motion.div>
          <motion.div className="float-card float-card-bottom" animate={{ y: [0, 7, 0] }} transition={{ duration: 4.5, repeat: Infinity }}><span className="float-card-icon orange"><Sparkles size={14} /></span><div><strong>You're on a 3 day streak</strong><small>Keep that good thing going</small></div></motion.div>
          <div className="visual-dot dot-a" /><div className="visual-dot dot-b" /><div className="visual-dot dot-c" />
          <div className="visual-caption"><CirclePlay size={14} /> YOUR FOCUS, IN A BETTER FLOW</div>
        </motion.div>
      </section>
      <footer className="welcome-footer"><span>Less pressure. More progress.</span><span><i /> DESIGNED FOR YOUR NEXT CHAPTER</span></footer>
    </main>
  );
}
