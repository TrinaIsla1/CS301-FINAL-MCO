// Provides a form for changing the signed-in user's password.
import { useState, type FormEvent } from "react";
import { updatePassword } from "../../services/authService";
import Alert from "../ui/Alert";
import Button from "../ui/Button";
import { inputCls, labelCls } from "../forms/inputStyles";

/** Change your own password any time from the profile page. */
// Takes no props and returns the password form with its status message.
export default function ChangePasswordCard() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);

  // Receives the form event, checks both passwords, and reports the update result.
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setMsg(null);
    if (password.length < 8) return setMsg({ kind: "error", text: "Password must be at least 8 characters." });
    if (password !== confirm) return setMsg({ kind: "error", text: "Passwords do not match." });
    setBusy(true);
    try { await updatePassword(password); setPassword(""); setConfirm(""); setMsg({ kind: "success", text: "Password updated." }); }
    catch (err) { setMsg({ kind: "error", text: (err as Error).message }); }
    finally { setBusy(false); }
  };

  return (
    <div className="max-w-xl rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="mb-3 text-lg font-semibold text-navy-900">Password</h2>
      <form onSubmit={submit} className="space-y-3">
        <div><label className={labelCls}>New password</label><input type="password" className={inputCls} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required minLength={8} /></div>
        <div><label className={labelCls}>Confirm new password</label><input type="password" className={inputCls} value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" required /></div>
        {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
        <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Change password"}</Button>
      </form>
    </div>
  );
}
