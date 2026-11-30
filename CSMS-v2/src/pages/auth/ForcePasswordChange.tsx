import { useState, type FormEvent } from "react";
import AuthCard from "./AuthCard";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import { inputCls, labelCls } from "../../components/forms/inputStyles";
import { useAuth } from "../../hooks/useAuth";
import { changeInitialPassword } from "../../services/authService";

/** Shown instead of the app while profiles.must_change_password is set (accounts created by an admin
 *  with a generated password). Choosing a new password lifts the gate. */
export default function ForcePasswordChange() {
  const { session, refresh, signOut } = useAuth();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setError("");
    if (password.length < 8) return setError("Password must be at least 8 characters.");
    if (password !== confirm) return setError("Passwords do not match.");
    setBusy(true);
    try { await changeInitialPassword(password); await refresh(); }
    catch (err) {
      const m = (err as Error).message;
      setError(/different from the old/i.test(m) ? "Choose a password different from the one you were given." : m);
    } finally { setBusy(false); }
  };

  return (
    <AuthCard title="Choose your own password" subtitle={`Signed in as ${session?.user.email ?? ""}. The password you were given is temporary: set your own to continue.`}>
      <form onSubmit={submit} className="space-y-4">
        <div><label className={labelCls}>New password</label><input type="password" className={inputCls} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required minLength={8} /></div>
        <div><label className={labelCls}>Confirm new password</label><input type="password" className={inputCls} value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" required /></div>
        {error && <Alert>{error}</Alert>}
        <Button type="submit" disabled={busy} className="w-full justify-center">{busy ? "Saving…" : "Save and continue"}</Button>
      </form>
      <p className="mt-4 text-center text-sm"><button type="button" onClick={signOut} className="text-teal-700 hover:underline">Sign out</button></p>
    </AuthCard>
  );
}
