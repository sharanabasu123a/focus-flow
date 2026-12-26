import { CloudDownload, HardDrive, Sparkles } from "lucide-react";

export default function CloudConflictDialog({ onUseCloud, onKeepLocal, busy, error, hasLocalCopy }) {
  return (
    <div className="cloud-conflict-backdrop">
      <section className="cloud-conflict-dialog" role="dialog" aria-modal="true" aria-labelledby="cloud-conflict-title">
        <span className="cloud-conflict-icon"><Sparkles size={20} /></span>
        <span className="eyebrow">WELCOME BACK</span>
        <h2 id="cloud-conflict-title">Which focus space should we keep?</h2>
        <p>{hasLocalCopy ? "There’s cloud progress and a verified account-local copy on this device. Choose one copy to continue with." : "There’s saved progress in your account. Use this copy or cancel and choose to import a browser copy explicitly."}</p>
        {error && <div className="account-message account-error">{error}</div>}
        <button className="button-primary conflict-cloud-button" disabled={busy} onClick={onUseCloud}><CloudDownload size={15} /> Use my account data</button>
        {hasLocalCopy && <button className="conflict-local-button" disabled={busy} onClick={onKeepLocal}><HardDrive size={15} /> Keep the account data on this device</button>}
        <small>You can export a backup any time from Preferences.</small>
      </section>
    </div>
  );
}
