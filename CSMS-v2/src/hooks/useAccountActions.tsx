// Provides account reset actions and status messages for admin tables.
import { useState, type ReactNode } from "react";
import { KeyRound } from "lucide-react";
import Alert from "../components/ui/Alert";
import { supabase } from "../lib/supabase";

export type AccountKind = "student" | "instructor";

/** Row button for the Students / Instructors pages: put someone's password back to the default. */
// Receives an account type and returns its reset button and status message.
export function useAccountActions(kind: AccountKind) {
  const [notice, setNotice] = useState<{ kind: "error" | "success"; text: string } | null>(null);

  // Receives an account row and asks the server to reset its password.
  const reset = async (row: { id: string; full_name: string }) => {
    if (!window.confirm(`Put ${row.full_name}'s password back to the default? Their current password stops working.`)) return;
    setNotice(null);
    const { error } = await supabase.rpc("admin_reset_password", { p_kind: kind, p_id: row.id });
    setNotice(error ? { kind: "error", text: error.message } : { kind: "success", text: `${row.full_name}'s password is back to the default.` });
  };

  // Receives a table row and returns a reset button when it has a login account.
  const rowAction = (row: any): ReactNode => row.auth_user_id ? (
    <button onClick={() => void reset(row)} className="rounded p-1.5 text-slate-500 hover:bg-slate-100" aria-label="Reset password" title="Reset password to default"><KeyRound className="h-4 w-4" /></button>
  ) : null;

  const dialogs: ReactNode = notice ? <Alert kind={notice.kind}>{notice.text}</Alert> : null;
  return { rowAction, dialogs };
}
