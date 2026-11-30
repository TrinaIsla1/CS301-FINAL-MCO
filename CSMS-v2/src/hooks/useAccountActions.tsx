import { useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { KeyRound, UserPlus } from "lucide-react";
import Alert from "../components/ui/Alert";
import Button from "../components/ui/Button";
import CredentialsModal from "../components/shared/CredentialsModal";
import { provisionAccounts, resetPassword, unregisteredIds, type AccountKind, type IssueResult } from "../services/accountService";

const TABLE: Record<AccountKind, string> = { student: "student_records", instructor: "instructors" };

/** Admin tools for students / instructors: create accounts with generated initial passwords, reset a password.
 *  Returns pieces to drop into <ResourcePage toolbar rowActions> plus the dialogs to render next to it. */
export function useAccountActions(kind: AccountKind) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState<{ kind: "error" | "info"; text: string } | null>(null);
  const [issued, setIssued] = useState<IssueResult | null>(null);

  const createAll = async () => {
    setNotice(null);
    try {
      setBusy("Checking…");
      const ids = await unregisteredIds(kind);
      if (ids.length === 0) { setNotice({ kind: "info", text: `Every active ${kind} with an email already has an account.` }); return; }
      if (!window.confirm(`Create accounts for ${ids.length} ${kind}${ids.length === 1 ? "" : "s"}? Each gets a generated initial password and must change it at first sign-in.`)) return;
      const result: IssueResult = { accounts: [], skipped: [] };
      try {
        const r = await provisionAccounts(kind, ids, (d, t) => setBusy(`Creating… ${d}/${t}`));
        result.accounts = r.accounts; result.skipped = r.skipped;
      } finally { void qc.invalidateQueries({ queryKey: [TABLE[kind]] }); }
      setIssued(result);
    } catch (e) { setNotice({ kind: "error", text: (e as Error).message }); }
    finally { setBusy(""); }
  };

  const reset = async (row: { id: string; full_name: string }) => {
    if (!window.confirm(`Issue a new initial password for ${row.full_name}? Their current password stops working.`)) return;
    setNotice(null);
    try {
      const a = await resetPassword(kind, row.id);
      setIssued({ accounts: [a], skipped: [] });
    } catch (e) { setNotice({ kind: "error", text: (e as Error).message }); }
  };

  const toolbar: ReactNode = (
    <Button variant="secondary" onClick={createAll} disabled={!!busy}><UserPlus className="h-4 w-4" /> {busy || "Create accounts"}</Button>
  );

  const rowAction = (row: any): ReactNode => row.auth_user_id && row.is_active !== false ? (
    <button onClick={() => void reset(row)} className="rounded p-1.5 text-slate-500 hover:bg-slate-100" aria-label="Reset password" title="Reset password"><KeyRound className="h-4 w-4" /></button>
  ) : null;

  const dialogs: ReactNode = (
    <>
      {notice && <Alert kind={notice.kind}>{notice.text}</Alert>}
      {issued && <CredentialsModal kind={kind} result={issued} onClose={() => setIssued(null)} />}
    </>
  );

  return { toolbar, rowAction, dialogs };
}
