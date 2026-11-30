import { supabase } from "../lib/supabase";
import { invokeEdge } from "../lib/edge";

export type AccountKind = "student" | "instructor";

export interface IssuedAccount { id: string; identifier: string; full_name: string; email: string; password: string }
export interface Skipped { identifier: string; reason: string }
export interface IssueResult { accounts: IssuedAccount[]; skipped: Skipped[] }

const TABLE: Record<AccountKind, string> = { student: "student_records", instructor: "instructors" };
export const ID_LABEL: Record<AccountKind, string> = { student: "student_number", instructor: "instructor_code" };
const BATCH = 25;   // the Edge Function accepts at most 50 per call

/** Ids of active records that have an email but no account yet. */
export async function unregisteredIds(kind: AccountKind): Promise<string[]> {
  const out: string[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from(TABLE[kind]).select("id")
      .is("auth_user_id", null).eq("is_active", true).not("email", "is", null)
      .order("id").range(from, from + 999);
    if (error) throw error;
    out.push(...(data ?? []).map((r) => r.id as string));
    if (!data || data.length < 1000) break;
  }
  return out;
}

/** Creates accounts (with generated initial passwords) in batches. Passwords exist only in the returned value. */
export async function provisionAccounts(kind: AccountKind, ids: string[], onProgress?: (done: number, total: number) => void): Promise<IssueResult> {
  const result: IssueResult = { accounts: [], skipped: [] };
  for (let i = 0; i < ids.length; i += BATCH) {
    const r = await invokeEdge<IssueResult>("admin-accounts", { action: "provision", kind, ids: ids.slice(i, i + BATCH) });
    result.accounts.push(...r.accounts); result.skipped.push(...r.skipped);
    onProgress?.(Math.min(i + BATCH, ids.length), ids.length);
  }
  return result;
}

/** Issues a new initial password for an existing account (they must change it on next sign-in). */
export async function resetPassword(kind: AccountKind, id: string): Promise<IssuedAccount> {
  const r = await invokeEdge<IssueResult>("admin-accounts", { action: "reset", kind, id });
  return r.accounts[0];
}
