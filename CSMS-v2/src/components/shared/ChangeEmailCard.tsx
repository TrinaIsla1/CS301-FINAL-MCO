// Provides a form for changing the signed-in user's email address.
import { useState, type FormEvent } from "react";
import { useAuth } from "../../hooks/useAuth";
import { changeEmail } from "../../services/authService";
import Alert from "../ui/Alert";
import Button from "../ui/Button";
import { inputCls, labelCls } from "../forms/inputStyles";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Change the email you sign in with. Takes effect immediately. */
// Takes no props and returns the email form with its status message.
export default function ChangeEmailCard() {
  const { session } = useAuth();
  const current = session?.user.email ?? "";
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);

  // Receives the form event, validates the new address, and reports the update result.
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setMsg(null);
    const target = email.trim().toLowerCase();
    if (!EMAIL_RE.test(target)) return setMsg({ kind: "error", text: "Enter a valid email address." });
    if (target === current.toLowerCase()) return setMsg({ kind: "error", text: "That is already your email." });
    setBusy(true);
    try { await changeEmail(target); setEmail(""); setMsg({ kind: "success", text: `Done. From now on sign in with ${target}.` }); }
    catch (err) { setMsg({ kind: "error", text: (err as Error).message }); }
    finally { setBusy(false); }
  };

  return (
    <div className="max-w-xl rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="mb-1 text-lg font-semibold text-navy-900">Sign-in email</h2>
      <p className="mb-3 text-sm text-slate-600">Currently <b>{current}</b>. Use an email you can access.</p>
      <form onSubmit={submit} className="space-y-3">
        <div><label className={labelCls}>New email</label>
          <input type="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required /></div>
        {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
        <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Change email"}</Button>
      </form>
    </div>
  );
}
