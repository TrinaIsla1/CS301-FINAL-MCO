// Provides a reusable searchable, paginated table and edit form for database records.
import { useMemo, useState, type ReactNode } from "react";
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, ArchiveRestore, ChevronLeft, ChevronRight, Pencil, Plus, Search } from "lucide-react";
import { supabase } from "../../lib/supabase";
import Alert from "../ui/Alert";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import Modal from "../ui/Modal";
import PageHeader from "../ui/PageHeader";
import Spinner from "../ui/Spinner";
import { inputCls, labelCls } from "../forms/inputStyles";

type Opt = { value: string; label: string };

export interface Field {
  name: string;
  label: string;
  type?: "text" | "number" | "email" | "date" | "select" | "checkbox";
  required?: boolean;
  step?: string;
  options?: Opt[];
  /** options loaded from another table */
  lookup?: { table: string; select?: string; label: (row: any) => string };
  /** allow an empty choice in selects */
  nullable?: boolean;
  /** shown in the form only when editing (e.g. accounts) */
  readOnlyOnEdit?: boolean;
  /** initial value of a checkbox when adding a record (default: true for is_active, otherwise false) */
  defaultChecked?: boolean;
}
export interface Column { key: string; label: string; render?: (row: any) => ReactNode }

interface Props {
  title: string;
  subtitle?: string;
  table: string;
  select?: string;
  orderBy?: string;
  columns: Column[];
  fields: Field[];
  allowCreate?: boolean;
  allowArchive?: boolean;
  /** extra buttons next to "Add" */
  toolbar?: ReactNode;
  /** extra icon buttons in each row's Actions cell */
  rowActions?: (row: any) => ReactNode;
  singular?: string;
  embedded?: boolean;
}

const PAGE_SIZE = 10;

// Receives table, column, field, and action settings; returns the matching record-management page.
export default function ResourcePage({
  title, subtitle, table, select = "*", orderBy, columns, fields,
  allowCreate = true, allowArchive = true, toolbar, rowActions, singular = "record", embedded = false,
}: Props) {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState<any | "new" | null>(null);
  const [form, setForm] = useState<Record<string, any>>({});
  const [error, setError] = useState("");
  const [showArchived, setShowArchived] = useState(false);

  const list = useQuery({
    queryKey: [table, select, orderBy],
    queryFn: async () => {
      let q = supabase.from(table).select(select);
      if (orderBy) q = q.order(orderBy, { ascending: true });
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const lookupFields = fields.filter((f) => f.lookup);
  const lookups = useQueries({
    queries: lookupFields.map((f) => ({
      queryKey: ["lookup", f.lookup!.table, f.lookup!.select ?? "*"],
      queryFn: async () => {
        const { data, error } = await supabase.from(f.lookup!.table).select(f.lookup!.select ?? "*");
        if (error) throw error;
        return (data ?? []) as any[];
      },
    })),
  });

  // Receives a form field and returns its fixed or database-backed choices.
  const optionsFor = (f: Field): Opt[] => {
    if (f.options) return f.options;
    const i = lookupFields.indexOf(f);
    const rows = (lookups[i]?.data ?? []) as any[];
    return rows.filter((r) => r.is_active !== false).map((r) => ({ value: r.id, label: f.lookup!.label(r) }))
      .sort((a, b) => a.label.localeCompare(b.label));
  };

  // Converts form values and creates or updates the selected database record.
  const save = useMutation({
    mutationFn: async () => {
      const payload: Record<string, unknown> = {};
      for (const f of fields) {
        if (editing !== "new" && f.readOnlyOnEdit) continue;
        let v = form[f.name];
        if (f.type === "checkbox") v = !!v;
        else if (v === "" || v === undefined) v = null;
        else if (f.type === "number") v = Number(v);
        if (f.required && (v === null || v === "")) throw new Error(`${f.label} is required.`);
        payload[f.name] = v;
      }
      const q = editing === "new"
        ? supabase.from(table).insert(payload)
        : supabase.from(table).update(payload).eq("id", editing.id);
      const { error } = await q;
      if (error) throw new Error(friendly(error));
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: [table] }); qc.invalidateQueries({ queryKey: ["lookup"] }); setEditing(null); },
    onError: (e: Error) => setError(e.message),
  });

  const toggle = useMutation({
    mutationFn: async (row: any) => {
      const { error } = await supabase.from(table).update({ is_active: !row.is_active }).eq("id", row.id);
      if (error) throw new Error(friendly(error));
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: [table] }); qc.invalidateQueries({ queryKey: ["lookup"] }); },
    onError: (e: Error) => alert(e.message),
  });

  const hasActive = (list.data ?? []).some((r) => "is_active" in r);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (list.data ?? [])
      .filter((r) => showArchived || r.is_active !== false)
      .filter((r) => !term || searchText(r).includes(term));
  }, [list.data, search, showArchived]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  // Keep the selected page valid when filtering or archiving reduces the result count.
  const current = Math.min(page, pages - 1);   // archiving / filtering can shrink the list under the current page
  const visible = filtered.slice(current * PAGE_SIZE, current * PAGE_SIZE + PAGE_SIZE);

  // Receives a record or the new-record marker and prepares the edit form.
  const openForm = (row: any | "new") => {
    setError("");
    setForm(row === "new"
      ? Object.fromEntries(fields.map((f) => [f.name, f.type === "checkbox" ? (f.defaultChecked ?? f.name === "is_active") : ""]))
      : { ...row });
    setEditing(row);
  };

  // Receives a row and column definition; returns the value to display in that cell.
  const cell = (row: any, c: Column) => {
    if (c.render) return c.render(row);
    const v = row[c.key];
    if (typeof v === "boolean") return <Badge tone={v ? "green" : "gray"}>{v ? "Active" : "Inactive"}</Badge>;
    return v === null || v === undefined || v === "" ? "—" : String(v);
  };

  return (
    <div>
      {embedded ? <h2 className="mb-3 text-lg font-semibold text-navy-900">{title}</h2>
        : <PageHeader title={title} subtitle={subtitle} actions={<>
            {toolbar}
            {allowCreate && <Button onClick={() => openForm("new")}><Plus className="h-4 w-4" /> Add {singular}</Button>}
          </>} />}
      {embedded && allowCreate && <div className="mb-3"><Button onClick={() => openForm("new")}><Plus className="h-4 w-4" /> Add {singular}</Button></div>}

      <div className="mb-3 flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-xs">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} placeholder="Search…" className={`${inputCls} pl-9`} />
        </div>
        {hasActive && (
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" checked={showArchived} onChange={(e) => { setShowArchived(e.target.checked); setPage(0); }} /> Show archived
          </label>
        )}
      </div>

      {list.isLoading ? <Spinner /> : list.error ? <Alert>{(list.error as Error).message}</Alert> : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                {columns.map((c) => <th key={c.key} className="px-4 py-2">{c.label}</th>)}
                <th className="px-4 py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.length === 0 && <tr><td colSpan={columns.length + 1} className="px-4 py-8 text-center text-slate-500">No records found.</td></tr>}
              {visible.map((row) => (
                <tr key={row.id} className={`border-t border-slate-100 ${row.is_active === false ? "opacity-60" : ""}`}>
                  {columns.map((c) => <td key={c.key} className="px-4 py-2">{cell(row, c)}</td>)}
                  <td className="whitespace-nowrap px-4 py-2 text-right">
                    {rowActions?.(row)}
                    <button onClick={() => openForm(row)} className="rounded p-1.5 text-slate-500 hover:bg-slate-100" aria-label="Edit"><Pencil className="h-4 w-4" /></button>
                    {allowArchive && "is_active" in row && (
                      <button onClick={() => toggle.mutate(row)} className="rounded p-1.5 text-slate-500 hover:bg-slate-100" aria-label={row.is_active ? "Archive" : "Restore"}>
                        {row.is_active ? <Archive className="h-4 w-4" /> : <ArchiveRestore className="h-4 w-4" />}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-3 flex items-center justify-between text-sm text-slate-500">
        <span>{filtered.length} record{filtered.length === 1 ? "" : "s"}</span>
        <div className="flex items-center gap-2">
          <button disabled={current === 0} onClick={() => setPage(current - 1)} className="rounded p-1 hover:bg-slate-100 disabled:opacity-40"><ChevronLeft className="h-4 w-4" /></button>
          <span>Page {current + 1} / {pages}</span>
          <button disabled={current + 1 >= pages} onClick={() => setPage(current + 1)} className="rounded p-1 hover:bg-slate-100 disabled:opacity-40"><ChevronRight className="h-4 w-4" /></button>
        </div>
      </div>

      {editing && (
        <Modal title={editing === "new" ? `Add ${singular}` : `Edit ${singular}`} onClose={() => setEditing(null)}>
          <form onSubmit={(e) => { e.preventDefault(); setError(""); save.mutate(); }} className="space-y-3">
            {fields.filter((f) => !(editing !== "new" && f.readOnlyOnEdit)).map((f) => (
              <div key={f.name}>
                {f.type === "checkbox" ? (
                  <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
                    <input type="checkbox" checked={!!form[f.name]} onChange={(e) => setForm({ ...form, [f.name]: e.target.checked })} /> {f.label}
                  </label>
                ) : (
                  <>
                    <label className={labelCls}>{f.label}{f.required && " *"}</label>
                    {f.type === "select" || f.lookup ? (
                      <select className={inputCls} value={form[f.name] ?? ""} onChange={(e) => setForm({ ...form, [f.name]: e.target.value })}>
                        {(f.nullable || !f.required) && <option value="">{f.nullable ? "— None —" : "Select…"}</option>}
                        {f.required && !f.nullable && <option value="">Select…</option>}
                        {optionsFor(f).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                      </select>
                    ) : (
                      <input className={inputCls} type={f.type ?? "text"} step={f.step} value={form[f.name] ?? ""}
                        onChange={(e) => setForm({ ...form, [f.name]: e.target.value })} />
                    )}
                  </>
                )}
              </div>
            ))}
            {error && <Alert>{error}</Alert>}
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
              <Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : "Save"}</Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

/** Text a user can actually see/search: strings and numbers (one level of joins deep), not ids or booleans. */
// Receives a database row and returns its searchable text in lower case.
function searchText(row: Record<string, any>): string {
  const parts: string[] = [];
  const walk = (o: Record<string, any>, depth: number) => {
    for (const [k, v] of Object.entries(o)) {
      if (k === "id" || k.endsWith("_id")) continue;
      if (typeof v === "string" || typeof v === "number") parts.push(String(v));
      else if (v && typeof v === "object" && !Array.isArray(v) && depth < 1) walk(v, depth + 1);
    }
  };
  walk(row, 0);
  return parts.join(" ").toLowerCase();
}

// Receives a database error and returns a user-friendly message.
function friendly(e: { code?: string; message: string }) {
  if (e.code === "23505") return e.message.includes("one_active_semester") ? "Another semester is already active. Deactivate it first." : "That value already exists (duplicate).";
  if (e.code === "23503") return "This record is referenced by other records.";
  if (e.code === "23514") return "A value is outside the allowed range.";
  if (e.code === "42501") return "You do not have permission to do that.";
  return e.message;
}
