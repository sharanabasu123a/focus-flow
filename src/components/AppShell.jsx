import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BarChart3, Bell, BookOpen, CalendarDays, ChevronDown, Flame, Focus, Gift, LayoutDashboard,
  Menu, MessageCircle, Settings2, ShieldCheck, Sparkles, X,
} from "lucide-react";

const navigation = [
  { id: "home", label: "Overview", icon: LayoutDashboard, group: "WORKSPACE" },
  { id: "planner", label: "Planner", icon: CalendarDays, group: "WORKSPACE" },
  { id: "focus", label: "Focus room", icon: Focus, group: "WORKSPACE" },
  { id: "distractions", label: "Distractions", icon: ShieldCheck, group: "WORKSPACE" },
  { id: "analytics", label: "Insights", icon: BarChart3, group: "GROW" },
  { id: "coach", label: "Flow coach", icon: MessageCircle, group: "GROW" },
  { id: "rewards", label: "Achievements", icon: Gift, group: "GROW" },
  { id: "settings", label: "Preferences", icon: Settings2, group: "ACCOUNT" },
];

export function AppShell({ page, onNavigate, profile, xp, children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const level = Math.floor(xp / 500) + 1;
  const groups = [...new Set(navigation.map((item) => item.group))];

  function navigate(id) {
    onNavigate(id);
    setSidebarOpen(false);
  }

  return (
    <div className={`app-shell accent-${profile.accent || "lime"}`}>
      <div className="ambient-glow glow-app" />
      {sidebarOpen && <button className="mobile-scrim" onClick={() => setSidebarOpen(false)} aria-label="Close menu" />}
      <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>
        <div className="sidebar-brand">
          <div className="wordmark"><span className="brand-symbol">F</span> focus<span>flow</span></div>
          <span className="sidebar-version">STUDY SPACE <span>✦</span></span>
        </div>
        <div className="workspace-switcher"><span className="workspace-avatar"><BookOpen size={16} /></span><span className="workspace-copy"><strong>My workspace</strong><small>Personal space</small></span><ChevronDown size={15} /></div>
        <nav className="sidebar-nav" aria-label="Main navigation">
          {groups.map((group) => (
            <div className="nav-group" key={group}>
              <span className="nav-group-label">{group}</span>
              {navigation.filter((item) => item.group === group).map(({ id, label, icon: Icon }) => (
                <button key={id} className={`nav-item ${page === id ? "active" : ""}`} onClick={() => navigate(id)}>
                  <Icon size={17} strokeWidth={1.8} /><span>{label}</span>
                  {id === "rewards" && <span className="nav-new">NEW</span>}
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="streak-mini"><span className="streak-fire"><Flame size={16} /></span><div><strong>Keep your flow</strong><small>Little by little adds up.</small></div><Sparkles size={15} /></div>
          <button className="profile-switch" onClick={() => navigate("settings")}><span className="profile-avatar">{(profile.name || "A").slice(0, 1).toUpperCase()}</span><span className="profile-copy"><strong>{profile.name || "Your profile"}</strong><small>Level {level} · {xp} XP</small></span><ChevronDown size={15} /></button>
        </div>
      </aside>
      <main className="main-stage">
        <header className="topbar">
          <button className="mobile-menu" onClick={() => setSidebarOpen(true)} aria-label="Open menu"><Menu size={21} /></button>
          <div className="breadcrumbs"><span>My workspace</span><span className="crumb-slash">/</span><strong>{navigation.find((item) => item.id === page)?.label}</strong></div>
          <div className="topbar-right">
            <div className="topbar-date"><span className="live-dot" /> YOUR PERSONAL FLOW</div>
            <button className="topbar-icon" onClick={() => navigate("settings")} aria-label="Notification preferences"><Bell size={17} /></button>
            <button className="topbar-avatar" onClick={() => navigate("settings")} aria-label="Open profile">{(profile.name || "A").slice(0, 1).toUpperCase()}</button>
          </div>
        </header>
        <div className="screen-wrap">
          <AnimatePresence mode="wait">
            <motion.div key={page} className="page-enter" initial={{ opacity: 0, y: 9 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -7 }} transition={{ duration: 0.19 }}>
              {children}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
      <div className="mobile-bottom-nav">
        {[navigation[0], navigation[1], navigation[2], navigation.find((item) => item.id === "analytics")].map(({ id, icon: Icon, label }) => <button key={id} className={page === id ? "active" : ""} onClick={() => navigate(id)} aria-label={label}><Icon size={19} /><span>{label === "Overview" ? "Home" : label === "Focus room" ? "Focus" : label.split(" ")[0]}</span></button>)}
      </div>
      <AnimatePresence>
        {sidebarOpen && <button className="sidebar-mobile-close" onClick={() => setSidebarOpen(false)} aria-label="Close menu"><X size={18} /></button>}
      </AnimatePresence>
      <span className="sr-only">App navigation is saved for this browser.</span>
    </div>
  );
}

export function Toast({ message }) {
  return (
    <AnimatePresence>
      {message && <motion.div className="toast-message" initial={{ opacity: 0, y: 18, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 10, scale: 0.98 }}><span className="toast-check"><Sparkles size={15} /></span>{message}</motion.div>}
    </AnimatePresence>
  );
}
