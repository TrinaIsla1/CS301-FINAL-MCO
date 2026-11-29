import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import AuthCard from "./AuthCard";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import { inputCls, labelCls } from "../../components/forms/inputStyles";
import { resendSignupCode, verifySignupCode } from "../../services/authService";

export default function VerifyEmail() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const [email, setEmail] = useState(params.get("email") ?? "");
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const verify = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      await verifySignupCode(email.trim(), code.trim());
      nav("/", { replace: true }); // session is active; roster linking runs automatically
    } catch { setMsg({ kind: "error", text: "That code is invalid or has expired." }); }
    finally { setBusy(false); }
  };

  const resend = async () => {
    setMsg(null);
    try { await resendSignupCode(email.trim()); setMsg({ kind: "success", text: "A new code was sent." }); }
    catch (e) { setMsg({ kind: "error", text: (e as Error).message }); }
  };

  return (
    <AuthCard title="Verify your email" subtitle="Enter the 6-digit code we sent to your school email.">
      <form onSubmit={verify} className="space-y-4">
        <div><label className={labelCls}>Email</label><input type="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
        <div>
          <label className={labelCls}>Verification code</label>
          <input inputMode="numeric" autoComplete="one-time-code" maxLength={8} className={`${inputCls} text-center text-lg tracking-[0.4em]`}
            value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} required />
        </div>
        {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
        <Button type="submit" disabled={busy || code.length < 6} className="w-full justify-center">{busy ? "Verifying…" : "Verify"}</Button>
      </form>
      <div className="mt-4 flex justify-between text-sm">
        <button onClick={resend} className="text-teal-700 hover:underline">Resend code</button>
        <Link to="/login" className="text-teal-700 hover:underline">Back to sign in</Link>
      </div>
    </AuthCard>
  );
}
