import { useState, type FormEvent } from "react";
import { useAuth } from "../../hooks/useAuth";
import { supabase } from "../../lib/supabase";
import { requestEmailChange, resendEmailChangeCode, verifyEmailChange } from "../../services/authService";
import Alert from "../ui/Alert";
import Button from "../ui/Button";
import { inputCls, labelCls } from "../forms/inputStyles";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Switch the login email: enter the new address -> a 6-digit code is sent to it -> enter the code.
 *  This is where email ownership is verified (registration needs no code). Used by students and instructors.
 *  The email you were given keeps working until the code is verified. */
export default function ChangeEmailCard() {
  const { session } = useAuth();
  const current = session?.user.email ?? "";
  const [step, setStep] = useState<"idle" | "code" | "done">("idle");
  const [newEmail, setNewEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "error" | "success" | "info"; text: string } | null>(null);

  const sendCode = async (e: FormEvent) => {
    e.preventDefault(); setMsg(null);
    const target = newEmail.trim().toLowerCase();
    if (!EMAIL_RE.test(target)) return setMsg({ kind: "error", text: "Enter a valid email address." });
    if (target === current.toLowerCase()) return setMsg({ kind: "error", text: "That is already your email." });
    setBusy(true);
    try {
      await requestEmailChange(target);
      setNewEmail(target); setCode(""); setStep("code");
      setMsg({ kind: "info", text: `We sent a 6-digit code to ${target}. Your sign-in email stays ${current} until you enter it.` });
    } catch (err) { setMsg({ kind: "error", text: (err as Error).message }); }
    finally { setBusy(false); }
  };

  const verify = async (e: FormEvent) => {
    e.preventDefault(); setMsg(null); setBusy(true);
    try {
      await verifyEmailChange(newEmail, code.trim());
      await supabase.auth.refreshSession();          // pull the updated email into the session
      setStep("done");
      setMsg({ kind: "success", text: `Done. From now on sign in with ${newEmail}.` });
    } catch { setMsg({ kind: "error", text: "That code is invalid or has expired." }); }
    finally { setBusy(false); }
  };

  const resend = async () => {
    setMsg(null);
    try { await resendEmailChangeCode(newEmail); setMsg({ kind: "success", text: "A new code was sent." }); }
    catch (err) { setMsg({ kind: "error", text: (err as Error).message }); }
  };

  const reset = () => { setStep("idle"); setNewEmail(""); setCode(""); setMsg(null); };

  return (
    <div className="max-w-xl rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="mb-1 text-lg font-semibold text-navy-900">Sign-in email</h2>
      <p className="mb-3 text-sm text-slate-600">Currently <b>{current}</b>. You can switch to a personal email; we'll send a code there to confirm it's yours. Until you do, keep signing in with the email you were given.</p>

      {step === "idle" && (
        <form onSubmit={sendCode} className="space-y-3">
          <div><label className={labelCls}>New email</label>
            <input type="email" className={inputCls} value={newEmail} onChange={(e) => setNewEmail(e.target.value)} autoComplete="email" required /></div>
          {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
          <Button type="submit" disabled={busy}>{busy ? "Sending…" : "Send verification code"}</Button>
        </form>
      )}

      {step === "code" && (
        <form onSubmit={verify} className="space-y-3">
          <div><label className={labelCls}>Verification code sent to {newEmail}</label>
            <input inputMode="numeric" autoComplete="one-time-code" maxLength={8} className={`${inputCls} text-center text-lg tracking-[0.4em]`}
              value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} required /></div>
          {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" disabled={busy || code.length < 6}>{busy ? "Verifying…" : "Verify and change email"}</Button>
            <Button type="button" variant="secondary" onClick={resend}>Resend code</Button>
            <button type="button" onClick={reset} className="text-sm text-teal-700 hover:underline">Use a different email</button>
          </div>
        </form>
      )}

      {step === "done" && (
        <div className="space-y-3">
          {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
          <button type="button" onClick={reset} className="text-sm text-teal-700 hover:underline">Change again</button>
        </div>
      )}
    </div>
  );
}
