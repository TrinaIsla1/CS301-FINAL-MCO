import { Download } from "lucide-react";
import Modal from "../ui/Modal";
import Alert from "../ui/Alert";
import Button from "../ui/Button";
import type { AccountKind, IssueResult } from "../../services/accountService";
import { downloadCredentialsCsv } from "../../utils/credentialsCsv";

/** Shows freshly issued initial passwords ONCE. They are not stored anywhere and cannot be shown again. */
export default function CredentialsModal({ kind, result, onClose }: { kind: AccountKind; result: IssueResult; onClose: () => void }) {
  const { accounts, skipped } = result;
  return (
    <Modal title={accounts.length ? `${accounts.length} initial password${accounts.length === 1 ? "" : "s"} issued` : "No accounts created"} onClose={onClose}>
      <div className="space-y-3 text-sm">
        {accounts.length > 0 && (
          <>
            <Alert kind="info">Save these now. Passwords are shown only once and cannot be looked up later (use <b>Reset password</b> to issue a new one). Each person must choose their own password when they first sign in.</Alert>
            <Button onClick={() => downloadCredentialsCsv(kind, accounts)}><Download className="h-4 w-4" /> Download CSV</Button>
            <div className="max-h-64 overflow-auto rounded-lg border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-slate-50 uppercase text-slate-500"><tr><th className="px-3 py-1.5">Name</th><th className="px-3 py-1.5">Email</th><th className="px-3 py-1.5">Password</th></tr></thead>
                <tbody>{accounts.map((a) => (
                  <tr key={a.id} className="border-t border-slate-100"><td className="px-3 py-1.5">{a.full_name}</td><td className="px-3 py-1.5">{a.email}</td><td className="px-3 py-1.5 font-mono text-sm">{a.password}</td></tr>
                ))}</tbody>
              </table>
            </div>
          </>
        )}
        {skipped.length > 0 && (
          <Alert><div className="font-medium">{skipped.length} skipped:</div>
            <ul className="mt-1 list-disc pl-5">{skipped.slice(0, 20).map((s, i) => <li key={i}>{s.identifier}: {s.reason}</li>)}</ul>
            {skipped.length > 20 && <div className="mt-1 text-xs">…and {skipped.length - 20} more.</div>}
          </Alert>
        )}
        <div className="flex justify-end"><Button variant="secondary" onClick={onClose}>Close</Button></div>
      </div>
    </Modal>
  );
}
