import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import AuthCard from "./AuthCard";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import { inputCls, labelCls } from "../../components/forms/inputStyles";
import { useAuth } from "../../hooks/useAuth";
import { requestPasswordReset, updatePassword } from "../../services/authService";

/** Two modes: request a reset link, or (after clicking the emailed link) set a new password.
 *  The recovery flag lives in AuthProvider (and is captured before the URL hash is consumed),
 *  so it cannot be missed the way a listener registered in this page's effect could. */
export default function ResetPassword() {
  const nav = useNavigate();
  const { recovery, clearRecovery, session, loading } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);

  const linkExpired = recovery && !loading && !session;   // arrived from a link, but no session came out of it
  const inRecovery = recovery && !linkExpired;

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setMsg(null);
    try {
      if (inRecovery) {
        if (password.length < 8) return setMsg({ kind: "error", text: "Password must be at least 8 characters." });
        await updatePassword(password);
        clearRecovery();
        nav("/", { replace: true });
      } else {
        await requestPasswordReset(email);
        // same message whether or not the account exists
        setMsg({ kind: "success", text: "If that email is registered, a reset link has been sent." });
      }
    } catch (err) { setMsg({ kind: "error", text: (err as Error).message }); }
  };

  return (
    <AuthCard title={inRecovery ? "Choose a new password" : "Reset password"}>
      <form onSubmit={submit} className="space-y-4">
        {linkExpired && <Alert>This reset link is invalid or has expired. Request a new one below.</Alert>}
        {inRecovery ? (
          <div><label className={labelCls}>New password</label><input type="password" className={inputCls} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required minLength={8} /></div>
        ) : (
          <div><label className={labelCls}>Email</label><input type="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
        )}
        {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
        <Button type="submit" disabled={inRecovery && loading} className="w-full justify-center">{inRecovery ? "Update password" : "Send reset link"}</Button>
      </form>
      <p className="mt-4 text-center text-sm"><Link to="/login" className="text-teal-700 hover:underline">Back to sign in</Link></p>
    </AuthCard>
  );
}
