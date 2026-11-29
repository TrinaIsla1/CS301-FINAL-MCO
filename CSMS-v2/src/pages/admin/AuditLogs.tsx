import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "../../lib/supabase";
import PageHeader from "../../components/ui/PageHeader";
import Spinner from "../../components/ui/Spinner";
import Alert from "../../components/ui/Alert";
import { inputCls } from "../../components/forms/inputStyles";

interface Log { id: number; actor_id: string | null; action: string; table_name: string; record_id: string | null; details: Record<string, any> | null; created_at: string }

/** One-line summary of what happened. UPDATE details are {field: {from, to}}; INSERT/DELETE hold the whole row. */
function summarize(l: Log): string {
  const d = l.details ?? {};
  if (l.action === "UPDATE") {
    const keys = Object.keys(d);
    return keys.length ? `Changed: ${keys.join(", ")}` : "—";
  }
  const label = d.full_name ?? d.subject_code ?? d.room_code ?? d.program_code ?? d.student_number ?? d.instructor_code ?? d.semester_name ?? d.section_name ?? d.email;
  return label ? String(label) : "—";
}

export default function AuditLogs() {
  const [table, setTable] = useState("");
  const logs = useQuery({
    queryKey: ["audit-logs"],
    queryFn: async () => {
      const { data, error } = await supabase.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(200);
      if (error) throw error;
      return data as Log[];
    },
  });
  // who did it: look the actors up once (admins can read all profiles)
  const actors = useQuery({
    queryKey: ["audit-actors"],
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("id, full_name, email");
      if (error) throw error;
      return new Map((data ?? []).map((p) => [p.id as string, (p.full_name || p.email || "Unknown") as string]));
    },
  });

  const tables = useMemo(() => [...new Set((logs.data ?? []).map((l) => l.table_name))].sort(), [logs.data]);
  const rows = (logs.data ?? []).filter((l) => !table || l.table_name === table);

  return (
    <div>
      <PageHeader title="Audit Logs" subtitle="Most recent 200 administrative changes. Expand a row to see exactly what changed." />
      <div className="mb-3">
        <select className={`${inputCls} max-w-xs`} value={table} onChange={(e) => setTable(e.target.value)} aria-label="Table">
          <option value="">All tables</option>{tables.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>
      {logs.isLoading ? <Spinner /> : logs.error ? <Alert>{(logs.error as Error).message}</Alert> : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr><th className="px-4 py-2">When</th><th className="px-4 py-2">Who</th><th className="px-4 py-2">Action</th><th className="px-4 py-2">Table</th><th className="px-4 py-2">Summary</th></tr>
            </thead>
            <tbody>
              {rows.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">No log entries.</td></tr>}
              {rows.map((l) => (
                <tr key={l.id} className="border-t border-slate-100 align-top">
                  <td className="whitespace-nowrap px-4 py-2">{new Date(l.created_at).toLocaleString()}</td>
                  <td className="px-4 py-2">{l.actor_id ? (actors.data?.get(l.actor_id) ?? l.actor_id.slice(0, 8)) : "System / SQL"}</td>
                  <td className="px-4 py-2">{l.action}</td>
                  <td className="px-4 py-2">{l.table_name}</td>
                  <td className="px-4 py-2">
                    <details>
                      <summary className="cursor-pointer">{summarize(l)}</summary>
                      <pre className="mt-2 max-w-md overflow-x-auto rounded bg-slate-50 p-2 text-xs">{JSON.stringify(l.details, null, 2)}</pre>
                      <div className="mt-1 font-mono text-xs text-slate-400">{l.record_id}</div>
                    </details>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
