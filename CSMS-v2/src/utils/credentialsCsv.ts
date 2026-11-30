import type { AccountKind, IssuedAccount } from "../services/accountService";
import { ID_LABEL } from "../services/accountService";

// Names/ids are free text: stop a leading = + - @ from being run as a formula when opened in Excel.
const cell = (v: string) => {
  const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return `"${safe.replace(/"/g, '""')}"`;
};

export function credentialsCsv(kind: AccountKind, accounts: IssuedAccount[]): string {
  const head = [ID_LABEL[kind], "full_name", "email", "initial_password"].join(",");
  const rows = accounts.map((a) => [cell(a.identifier), cell(a.full_name), cell(a.email), cell(a.password)].join(","));
  return [head, ...rows].join("\r\n") + "\r\n";
}

export function downloadCredentialsCsv(kind: AccountKind, accounts: IssuedAccount[]) {
  const url = URL.createObjectURL(new Blob([credentialsCsv(kind, accounts)], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url; a.download = `${kind}_initial_passwords.csv`; a.click();
  URL.revokeObjectURL(url);
}
