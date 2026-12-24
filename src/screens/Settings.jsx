import { useEffect, useState } from "react";
import { Bell, Check, CircleUserRound, Clock3, Goal, Moon, Save, ShieldCheck, Volume2 } from "lucide-react";

const accents = [
  { id: "lime", label: "Soft lime", color: "#b1f27c" },
  { id: "blue", label: "Still blue", color: "#82aaff" },
  { id: "violet", label: "Gentle violet", color: "#b7a0ff" },
  { id: "coral", label: "Warm coral", color: "#ff9d87" },
];

export default function Settings({ profile, backupData, settings, onProfileChange, onSettingChange, onReset, onToast, account, accountPanel }) {
  const [draft, setDraft] = useState(profile);
  useEffect(() => setDraft(profile), [profile]);

  async function toggleNotifications(enabled) {
    if (!enabled) {
      onSettingChange("notifications", false);
      onToast("In-app reminders turned off");
      return;
    }
    if (!("Notification" in window)) {
      onToast("This browser doesn’t support desktop notifications");
      return;
    }
    const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
    if (permission === "granted") {
      onSettingChange("notifications", true);
      onToast("Gentle session reminders enabled");
    } else {
      onSettingChange("notifications", false);
      onToast("Notification permission wasn’t granted");
    }
  }

  function saveProfile(event) {
    event.preventDefault();
    onProfileChange(draft);
    onToast("Your preferences are saved");
  }

  function exportData() {
    const blob = new Blob([JSON.stringify({ ...backupData, exportedAt: new Date().toISOString() }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "focus-flow-backup.json";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
    onToast("Your Focus Flow backup is ready");
  }

  return (
    <div className="screen-page settings-page">
      <div className="page-intro"><div><span className="eyebrow">MAKE IT FEEL LIKE YOURS</span><h1>Your preferences<span className="title-period">.</span></h1><p>Your space, your pace, your way of doing things.</p></div><span className="page-intro-chip"><ShieldCheck size={14} /> {account ? "ACCOUNT & CLOUD SYNC" : "SAVED ON THIS DEVICE"}</span></div>
      <form onSubmit={saveProfile}>
        <section className="card settings-section">
          <div className="settings-section-head"><span className="settings-section-icon"><CircleUserRound size={18} /></span><div><h2>Your profile</h2><p>A few details to make your focus space feel personal.</p></div></div>
          <div className="settings-fields"><label className="settings-field"><span>YOUR NAME</span><input value={draft.name || ""} maxLength={32} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} /></label><label className="settings-field"><span>EMAIL ADDRESS</span><input type="email" readOnly={Boolean(account)} value={account?.email || draft.email || ""} onChange={(event) => setDraft((current) => ({ ...current, email: event.target.value }))} /><small>{account ? "Managed by your signed-in Supabase account." : "This profile email is stored only with your local study data."}</small></label><label className="settings-field field-wide"><span>WHAT ARE YOU WORKING TOWARD?</span><select value={draft.goal || "Build a consistent study habit"} onChange={(event) => setDraft((current) => ({ ...current, goal: event.target.value }))}>{["Get better grades", "Build a consistent study habit", "Finish a big project", "Feel less overwhelmed"].map((item) => <option key={item}>{item}</option>)}</select></label></div>
        </section>
        <section className="card settings-section">
          <div className="settings-section-head"><span className="settings-section-icon"><Goal size={18} /></span><div><h2>Your daily rhythm</h2><p>Set a comfortable target. It’s a guide, not a rule.</p></div></div>
          <div className="settings-fields rhythm-fields"><label className="settings-field"><span>DAILY FOCUS GOAL</span><select value={draft.dailyGoalMinutes} onChange={(event) => setDraft((current) => ({ ...current, dailyGoalMinutes: Number(event.target.value) }))}>{[30, 60, 90, 120, 180, 240].map((value) => <option value={value} key={value}>{value / 60 < 1 ? `${value} minutes` : `${value / 60} ${value / 60 === 1 ? "hour" : "hours"}`}</option>)}</select></label><label className="settings-field"><span>PREFERRED FOCUS SESSION</span><select value={draft.focusMinutes} onChange={(event) => setDraft((current) => ({ ...current, focusMinutes: Number(event.target.value) }))}>{[15, 25, 45, 60].map((value) => <option value={value} key={value}>{value} minutes</option>)}</select></label></div>
          <div className="settings-help"><Clock3 size={14} /><span>Your focus session length can also be adjusted right in the focus room.</span></div>
        </section>
        <section className="card settings-section">
          <div className="settings-section-head"><span className="settings-section-icon"><Moon size={18} /></span><div><h2>Your space</h2><p>Little touches that make it feel right.</p></div></div>
          <div className="accent-picker"><span>ACCENT COLOR</span><div>{accents.map((accent) => <button type="button" key={accent.id} className={`accent-choice ${draft.accent === accent.id ? "selected" : ""}`} onClick={() => setDraft((current) => ({ ...current, accent: accent.id }))} style={{ "--choice-color": accent.color }} aria-label={accent.label} aria-pressed={draft.accent === accent.id}>{draft.accent === accent.id && <Check size={14} />}</button>)}</div></div>
        </section>
        <section className="card settings-section">
          <div className="settings-section-head"><span className="settings-section-icon"><Bell size={18} /></span><div><h2>Gentle reminders</h2><p>Choose which nudges feel helpful to you.</p></div></div>
          <div className="setting-toggle-row"><span className="setting-toggle-icon"><Volume2 size={16} /></span><div><strong>Session completion sound</strong><small>A soft chime when your timer ends.</small></div><button type="button" className={`switch ${settings.sound ? "on" : ""}`} role="switch" aria-checked={settings.sound} onClick={() => { onSettingChange("sound", !settings.sound); onToast(settings.sound ? "Session sounds turned off" : "Session sounds turned on"); }}><i /></button></div>
          <div className="setting-toggle-row"><span className="setting-toggle-icon"><Bell size={16} /></span><div><strong>Desktop notifications</strong><small>Browser notifications for gentle session reminders.</small></div><button type="button" className={`switch ${settings.notifications ? "on" : ""}`} role="switch" aria-checked={settings.notifications} onClick={() => toggleNotifications(!settings.notifications)}><i /></button></div>
        </section>
        <div className="settings-save-row"><span><ShieldCheck size={14} /> {account ? "Changes sync to your account automatically." : "Your data is saved in this browser."}</span><button className="button-primary" type="submit"><Save size={15} /> Save changes</button></div>
      </form>
      {accountPanel}
      <div className="settings-data-actions"><button type="button" onClick={exportData}>Export my data</button><button type="button" onClick={onReset}>Start over</button></div>
    </div>
  );
}
