import { useState } from "react";
import { AlertCircle, CheckCircle2, Cloud, CloudOff, LoaderCircle, LockKeyhole, LogIn, LogOut, Trash2, UserPlus } from "lucide-react";

const statusLabels = {
  local: "Browser-only mode",
  loading: "Checking your saved session",
  "signed-out": "Not signed in",
  conflict: "Choose which copy to keep",
  saving: "Syncing your changes",
  synced: "Cloud sync is up to date",
  error: "Cloud sync needs attention",
};

export default function AccountPanel({
  user,
  status,
  error,
  isConfigured,
  configError,
  onSignIn,
  onSignUp,
  onSignOut,
  onRetry,
  onImportLegacy,
  onDeleteAccount,
  cleanupRecoveryPending,
  onRetryLocalCleanup,
}) {
  const [mode, setMode] = useState("sign_in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const isSyncing = status === "loading" || status === "saving";

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      if (mode === "sign_in") {
        await onSignIn(email.trim(), password);
        setMessage("You’re signed in. Your focus space is ready.");
      } else {
        const sessionCreated = await onSignUp(email.trim(), password);
        setMessage(sessionCreated ? "Your account is ready and this device is syncing." : "Check your email to confirm your new account, then sign in here.");
      }
      setPassword("");
    } catch (requestError) {
      setMessage(requestError.message || "Your account request couldn’t be completed.");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    setMessage("");
    try {
      await onSignOut();
      setMessage("You’re signed out. This device still has its local copy.");
    } catch (requestError) {
      setMessage(requestError.message || "Could not sign out.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteAccount() {
    if (!onDeleteAccount) return;
    setBusy(true);
    setMessage("");
    try {
      await onDeleteAccount();
      setMessage("Account and cloud data deleted. Your signed-out browser copy remains separate.");
      setDeleteConfirm(false);
    } catch (requestError) {
      setMessage(requestError.message || "The account could not be deleted.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card account-panel settings-section">
      <div className="settings-section-head">
        <span className="settings-section-icon"><Cloud size={18} /></span>
        <div><h2>Account & cloud sync</h2><p>Your local copy remains available if you sign out or go offline.</p></div>
      </div>
      {cleanupRecoveryPending && <div className="account-message account-error"><AlertCircle size={14} />The account was deleted in the cloud, but its local browser snapshot still needs clearing.<button type="button" className="account-secondary-action" onClick={async () => { setBusy(true); setMessage(""); try { await onRetryLocalCleanup(); setMessage("The deleted account’s browser snapshot was cleared."); } catch (requestError) { setMessage(requestError.message || "Could not clear the account’s browser snapshot."); } finally { setBusy(false); } }} disabled={busy}>Retry local cleanup</button></div>}
      {user ? (
        <div className="account-connected">
          <div className="account-connected-user"><span className="account-connected-avatar">{(user.email || "F").slice(0, 1).toUpperCase()}</span><div><strong>{user.email}</strong><small>Signed in to your Focus Flow account</small></div></div>
          <div className={`cloud-status status-${status}`}><span>{isSyncing ? <LoaderCircle size={14} className="status-spin" /> : status === "synced" ? <CheckCircle2 size={14} /> : status === "error" ? <AlertCircle size={14} /> : <Cloud size={14} />}</span>{statusLabels[status] || statusLabels.loading}</div>
          {error && <div className="account-message account-error"><AlertCircle size={14} />{error}</div>}
          {status === "error" && <button className="account-secondary-action" onClick={onRetry}><Cloud size={14} /> Try cloud sync again</button>}
          {onImportLegacy && status === "synced" && <button className="account-secondary-action" onClick={async () => { setBusy(true); setMessage(""); try { await onImportLegacy(); setMessage("The legacy browser copy was explicitly imported into this account."); } catch (requestError) { if (requestError.message !== "Import cancelled.") setMessage(requestError.message || "Could not import the browser copy."); } finally { setBusy(false); } }} disabled={busy}><Cloud size={14} /> Import legacy browser data</button>}
          <button className="account-signout" onClick={signOut} disabled={busy}><LogOut size={14} /> Sign out</button>
          {onDeleteAccount && (
            <div className="account-delete-zone">
              {!deleteConfirm ? (
                <button type="button" className="account-delete-button" onClick={() => setDeleteConfirm(true)} disabled={busy}><Trash2 size={14} /> Delete account and cloud data</button>
              ) : (
                <div className="account-delete-confirm">
                  <strong>Delete this account permanently?</strong>
                  <p>This removes your Supabase account, cloud progress, and this account’s browser snapshot. It does not automatically delete the separate anonymous browser copy.</p>
                  <div>
                    <button type="button" className="account-delete-confirm-button" onClick={deleteAccount} disabled={busy}>{busy ? "Deleting…" : "Yes, delete everything"}</button>
                    <button type="button" className="account-mode-toggle" onClick={() => setDeleteConfirm(false)} disabled={busy}>Cancel</button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      ) : isConfigured ? (
        <form className="account-form" onSubmit={submit}>
          <div className="cloud-status"><span><CloudOff size={14} /></span>{statusLabels[status] || statusLabels["signed-out"]}</div>
          <label className="settings-field"><span>EMAIL ADDRESS</span><input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></label>
          <label className="settings-field"><span>PASSWORD</span><input type="password" autoComplete={mode === "sign_in" ? "current-password" : "new-password"} required minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" /></label>
          <div className="account-form-actions"><button className="button-primary" type="submit" disabled={busy}>{mode === "sign_in" ? <LogIn size={14} /> : <UserPlus size={14} />}{busy ? "Please wait…" : mode === "sign_in" ? "Sign in & sync" : "Create account"}</button><button type="button" className="account-mode-toggle" onClick={() => { setMode(mode === "sign_in" ? "sign_up" : "sign_in"); setMessage(""); }}>{mode === "sign_in" ? "New here? Create an account" : "Already have an account? Sign in"}</button></div>
          {message && <div className="account-message"><CheckCircle2 size={14} />{message}</div>}
          {error && <div className="account-message account-error"><AlertCircle size={14} />{error}</div>}
          <p className="account-security-note"><LockKeyhole size={12} /> Your password is handled by Supabase Auth and is never stored in Focus Flow.</p>
        </form>
      ) : (
        <div className="cloud-setup-note">
          <div className="cloud-status"><span>{configError ? <AlertCircle size={14} /> : <CloudOff size={14} />}</span>{configError ? "Supabase settings need attention" : statusLabels.local}</div>
          <p>{configError || "To enable accounts and cloud sync, copy .env.example to .env.local and set your Supabase project URL and publishable anon key."}</p>
          <p className="cloud-setup-footnote">Until then, this app continues to save your study data in this browser.</p>
        </div>
      )}
    </section>
  );
}
