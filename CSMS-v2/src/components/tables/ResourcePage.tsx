import { Fragment, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import {
  Archive,
  ArchiveRestore,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react'
import { supabase } from '../../lib/supabase'
import Alert from '../ui/Alert'
import Badge from '../ui/Badge'
import Button from '../ui/Button'
import Modal from '../ui/Modal'
import PageHeader from '../ui/PageHeader'
import Spinner from '../ui/Spinner'
import { inputCls, labelCls } from '../forms/inputStyles'

type Opt = { value: string; label: string }

export interface Field {
  name: string
  label: string
  type?: 'text' | 'number' | 'email' | 'date' | 'select' | 'checkbox'
  required?: boolean
  step?: string
  options?: Opt[]
  /** options loaded from another table */
  lookup?: { table: string; select?: string; label: (row: any) => string }
  /** allow an empty choice in selects */
  nullable?: boolean
  /** shown in the form only when editing (e.g. accounts) */
  readOnlyOnEdit?: boolean
  /** initial value of a checkbox when adding a record (default: true for is_active, otherwise false) */
  defaultChecked?: boolean
}
export interface Column {
  key: string
  label: string
  render?: (row: any) => ReactNode
}

interface Props {
  title: string
  subtitle?: string
  table: string
  select?: string
  orderBy?: string
  columns: Column[]
  fields: Field[]
  allowCreate?: boolean
  allowArchive?: boolean
  /** show a delete button in each row (needs a DELETE policy for admins on the table; default true) */
  allowDelete?: boolean
  /** text shown in the delete confirmation, e.g. the person's name or the room code */
  rowLabel?: (row: any) => string
  /** extra buttons next to "Add" */
  toolbar?: ReactNode
  /** extra icon buttons in each row's Actions cell */
  rowActions?: (row: any) => ReactNode
  singular?: string
  embedded?: boolean
  /** sort rows in the browser (after search/archive filtering); overrides the order coming from the database */
  compare?: (a: any, b: any) => number
  /** show a heading row whenever this value changes between consecutive rows (rows should be sorted so groups are contiguous) */
  groupBy?: (row: any) => string
  /** extra controls (e.g. dropdown filters) shown beside the search box */
  filters?: ReactNode
  /** keep only rows for which this returns true; pass a memoised (useCallback) function so paging resets when it changes */
  rowFilter?: (row: any) => boolean
  searchPlaceholder?: string
}

const PAGE_SIZE = 10

export default function ResourcePage({
  title,
  subtitle,
  table,
  select = '*',
  orderBy,
  columns,
  fields,
  allowCreate = true,
  allowArchive = true,
  allowDelete = true,
  rowLabel,
  toolbar,
  rowActions,
  singular = 'record',
  embedded = false,
  compare,
  groupBy,
  filters,
  rowFilter,
  searchPlaceholder = 'Search…',
}: Props) {
  const qc = useQueryClient()
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [editing, setEditing] = useState<any | 'new' | null>(null)
  const [form, setForm] = useState<Record<string, any>>({})
  const [error, setError] = useState('')
  const [showArchived, setShowArchived] = useState(false)
  // The row waiting for delete confirmation (null when the dialog is closed).
  const [toDelete, setToDelete] = useState<any | null>(null)
  const [deleteError, setDeleteError] = useState('')

  const list = useQuery({
    queryKey: [table, select, orderBy],
    queryFn: async () => {
      let q = supabase.from(table).select(select)
      if (orderBy) q = q.order(orderBy, { ascending: true })
      const { data, error } = await q
      if (error) throw error
      return (data ?? []) as any[]
    },
  })

  const lookupFields = fields.filter((f) => f.lookup)
  const lookups = useQueries({
    queries: lookupFields.map((f) => ({
      queryKey: ['lookup', f.lookup!.table, f.lookup!.select ?? '*'],
      queryFn: async () => {
        const { data, error } = await supabase
          .from(f.lookup!.table)
          .select(f.lookup!.select ?? '*')
        if (error) throw error
        return (data ?? []) as any[]
      },
    })),
  })

  const optionsFor = (f: Field): Opt[] => {
    if (f.options) return f.options
    const i = lookupFields.indexOf(f)
    const rows = (lookups[i]?.data ?? []) as any[]
    return rows
      .filter((r) => r.is_active !== false)
      .map((r) => ({ value: r.id, label: f.lookup!.label(r) }))
      .sort((a, b) => a.label.localeCompare(b.label))
  }

  const save = useMutation({
    mutationFn: async () => {
      const payload: Record<string, unknown> = {}
      for (const f of fields) {
        if (editing !== 'new' && f.readOnlyOnEdit) continue
        let v = form[f.name]
        if (f.type === 'checkbox') v = !!v
        else if (v === '' || v === undefined) v = null
        else if (f.type === 'number') v = Number(v)
        if (f.required && (v === null || v === ''))
          throw new Error(`${f.label} is required.`)
        payload[f.name] = v
      }
      const q =
        editing === 'new'
          ? supabase.from(table).insert(payload)
          : supabase.from(table).update(payload).eq('id', editing.id)
      const { error } = await q
      if (error) throw new Error(friendly(error))
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [table] })
      qc.invalidateQueries({ queryKey: ['lookup'] })
      setEditing(null)
    },
    onError: (e: Error) => setError(e.message),
  })

  const toggle = useMutation({
    mutationFn: async (row: any) => {
      const { error } = await supabase
        .from(table)
        .update({ is_active: !row.is_active })
        .eq('id', row.id)
      if (error) throw new Error(friendly(error))
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [table] })
      qc.invalidateQueries({ queryKey: ['lookup'] })
    },
    onError: (e: Error) => alert(e.message),
  })

  // Permanently removes one row after the admin confirms it.
  const remove = useMutation({
    mutationFn: async (row: any) => {
      const { data, error } = await supabase
        .from(table)
        .delete()
        .eq('id', row.id)
        .select('id')
      if (error) throw new Error(friendly(error, 'delete'))
      // A blocked delete (no policy) returns no error and no rows, so check that something was removed.
      if (!data?.length)
        throw new Error(
          'Nothing was deleted. You may not have permission to delete this record.',
        )
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [table] })
      qc.invalidateQueries({ queryKey: ['lookup'] })
      qc.invalidateQueries({ queryKey: ['admin-stats'] })
      setToDelete(null)
    },
    onError: (e: Error) => setDeleteError(e.message),
  })

  const hasActive = (list.data ?? []).some((r) => 'is_active' in r)

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    const rows = (list.data ?? [])
      .filter((r) => showArchived || r.is_active !== false)
      .filter((r) => !rowFilter || rowFilter(r))
      .filter((r) => !term || searchText(r).includes(term))
    return compare ? [...rows].sort(compare) : rows
  }, [list.data, search, showArchived, compare, rowFilter])

  useEffect(() => {
    setPage(0)
  }, [rowFilter])

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const current = Math.min(page, pages - 1) // archiving / filtering can shrink the list under the current page
  const visible = filtered.slice(
    current * PAGE_SIZE,
    current * PAGE_SIZE + PAGE_SIZE,
  )

  const openForm = (row: any | 'new') => {
    setError('')
    setForm(
      row === 'new'
        ? Object.fromEntries(
            fields.map((f) => [
              f.name,
              f.type === 'checkbox'
                ? (f.defaultChecked ?? f.name === 'is_active')
                : '',
            ]),
          )
        : { ...row },
    )
    setEditing(row)
  }

  const cell = (row: any, c: Column) => {
    if (c.render) return c.render(row)
    const v = row[c.key]
    if (typeof v === 'boolean')
      return (
        <Badge tone={v ? 'green' : 'gray'}>{v ? 'Active' : 'Inactive'}</Badge>
      )
    return v === null || v === undefined || v === '' ? '—' : String(v)
  }

  return (
    <div>
      {embedded ? (
        <h2 className="mb-3 text-lg font-semibold text-navy-900">{title}</h2>
      ) : (
        <PageHeader
          title={title}
          subtitle={subtitle}
          actions={
            <>
              {toolbar}
              {allowCreate && (
                <Button onClick={() => openForm('new')}>
                  <Plus className="h-4 w-4" /> Add {singular}
                </Button>
              )}
            </>
          }
        />
      )}
      {embedded && allowCreate && (
        <div className="mb-3">
          <Button onClick={() => openForm('new')}>
            <Plus className="h-4 w-4" /> Add {singular}
          </Button>
        </div>
      )}

      <div className="mb-3 flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-xs">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(0)
            }}
            placeholder={searchPlaceholder}
            className={`${inputCls} pl-9`}
          />
        </div>
        {filters}
        {hasActive && (
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(e) => {
                setShowArchived(e.target.checked)
                setPage(0)
              }}
            />{' '}
            Show archived
          </label>
        )}
      </div>

      {list.isLoading ? (
        <Spinner />
      ) : list.error ? (
        <Alert>{(list.error as Error).message}</Alert>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                {columns.map((c) => (
                  <th key={c.key} className="px-4 py-2">
                    {c.label}
                  </th>
                ))}
                <th className="px-4 py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.length === 0 && (
                <tr>
                  <td
                    colSpan={columns.length + 1}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    No records found.
                  </td>
                </tr>
              )}
              {visible.map((row, i) => {
                const group = groupBy?.(row)
                const showGroup =
                  group !== undefined &&
                  (i === 0 || group !== groupBy!(visible[i - 1]))
                return (
                  <Fragment key={row.id}>
                    {showGroup && (
                      <tr className="border-t border-slate-200 bg-slate-100">
                        <td
                          colSpan={columns.length + 1}
                          className="px-4 py-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600"
                        >
                          {group}
                        </td>
                      </tr>
                    )}
                    <tr
                      className={`border-t border-slate-100 ${row.is_active === false ? 'opacity-60' : ''}`}
                    >
                      {columns.map((c) => (
                        <td key={c.key} className="px-4 py-2">
                          {cell(row, c)}
                        </td>
                      ))}
                      <td className="whitespace-nowrap px-4 py-2 text-right">
                        {rowActions?.(row)}
                        <button
                          onClick={() => openForm(row)}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100"
                          aria-label="Edit"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        {allowArchive && 'is_active' in row && (
                          <button
                            onClick={() => toggle.mutate(row)}
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100"
                            aria-label={row.is_active ? 'Archive' : 'Restore'}
                          >
                            {row.is_active ? (
                              <Archive className="h-4 w-4" />
                            ) : (
                              <ArchiveRestore className="h-4 w-4" />
                            )}
                          </button>
                        )}
                        {allowDelete && (
                          <button
                            onClick={() => {
                              setDeleteError('')
                              setToDelete(row)
                            }}
                            className="rounded p-1.5 text-red-500 hover:bg-red-50"
                            aria-label="Delete"
                            title="Delete"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  </Fragment>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-3 flex items-center justify-between text-sm text-slate-500">
        <span>
          {filtered.length} record{filtered.length === 1 ? '' : 's'}
        </span>
        <div className="flex items-center gap-2">
          <button
            disabled={current === 0}
            onClick={() => setPage(current - 1)}
            className="rounded p-1 hover:bg-slate-100 disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span>
            Page {current + 1} / {pages}
          </span>
          <button
            disabled={current + 1 >= pages}
            onClick={() => setPage(current + 1)}
            className="rounded p-1 hover:bg-slate-100 disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {editing && (
        <Modal
          title={editing === 'new' ? `Add ${singular}` : `Edit ${singular}`}
          onClose={() => setEditing(null)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault()
              setError('')
              save.mutate()
            }}
            className="space-y-3"
          >
            {fields
              .filter((f) => !(editing !== 'new' && f.readOnlyOnEdit))
              .map((f) => (
                <div key={f.name}>
                  {f.type === 'checkbox' ? (
                    <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={!!form[f.name]}
                        onChange={(e) =>
                          setForm({ ...form, [f.name]: e.target.checked })
                        }
                      />{' '}
                      {f.label}
                    </label>
                  ) : (
                    <>
                      <label className={labelCls}>
                        {f.label}
                        {f.required && ' *'}
                      </label>
                      {f.type === 'select' || f.lookup ? (
                        <select
                          className={inputCls}
                          value={form[f.name] ?? ''}
                          onChange={(e) =>
                            setForm({ ...form, [f.name]: e.target.value })
                          }
                        >
                          {(f.nullable || !f.required) && (
                            <option value="">
                              {f.nullable ? '— None —' : 'Select…'}
                            </option>
                          )}
                          {f.required && !f.nullable && (
                            <option value="">Select…</option>
                          )}
                          {optionsFor(f).map((o) => (
                            <option key={o.value} value={o.value}>
                              {o.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          className={inputCls}
                          type={f.type ?? 'text'}
                          step={f.step}
                          value={form[f.name] ?? ''}
                          onChange={(e) =>
                            setForm({ ...form, [f.name]: e.target.value })
                          }
                        />
                      )}
                    </>
                  )}
                </div>
              ))}
            {error && <Alert>{error}</Alert>}
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setEditing(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={save.isPending}>
                {save.isPending ? 'Saving…' : 'Save'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {toDelete && (
        <Modal
          title={`Delete ${singular}`}
          onClose={() => !remove.isPending && setToDelete(null)}
        >
          <div className="space-y-3">
            <p className="text-sm text-slate-700">
              Permanently delete{' '}
              <span className="font-semibold">
                {(rowLabel ?? defaultRowLabel)(toDelete)}
              </span>
              ? This can't be undone.
              {toDelete.auth_user_id &&
                ' Their login account will be deleted too.'}
              {'is_active' in toDelete &&
                ' If you only want to hide it, use Archive instead.'}
            </p>
            {deleteError && <Alert>{deleteError}</Alert>}
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setToDelete(null)}
                disabled={remove.isPending}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                onClick={() => remove.mutate(toDelete)}
                disabled={remove.isPending}
              >
                {remove.isPending ? 'Deleting…' : 'Delete'}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}

/** A readable name for a row of any table, used in the delete confirmation. */
function defaultRowLabel(row: Record<string, any>): string {
  const pick = (...keys: string[]) =>
    keys.map((k) => row[k]).find((v) => typeof v === 'string' && v.trim())
  if (row.academic_year) return `${row.academic_year} · ${row.semester_name}`
  if (row.subject_code) return `${row.subject_code} – ${row.subject_name}`
  if (row.room_code) return `${row.room_code} – ${row.room_name}`
  if (row.program_code) return `${row.program_code} – ${row.program_name}`
  if (row.section_name) {
    const prefix = [row.programs?.program_code, row.year_levels?.year_number]
      .filter((v) => v !== undefined && v !== null)
      .join(' ')
    return `${prefix ? prefix + '-' : ''}${row.section_name}`
  }
  return (
    pick('full_name', 'year_name', 'email', 'student_number') ?? 'this record'
  )
}

/** Text a user can actually see/search: strings and numbers (one level of joins deep), not ids or booleans. */
function searchText(row: Record<string, any>): string {
  const parts: string[] = []
  const walk = (o: Record<string, any>, depth: number) => {
    for (const [k, v] of Object.entries(o)) {
      if (k === 'id' || k.endsWith('_id')) continue
      if (typeof v === 'string' || typeof v === 'number') parts.push(String(v))
      else if (v && typeof v === 'object' && !Array.isArray(v) && depth < 1)
        walk(v, depth + 1)
    }
  }
  walk(row, 0)
  return parts.join(' ').toLowerCase()
}

function friendly(
  e: { code?: string; message: string },
  action: 'save' | 'delete' = 'save',
) {
  if (action === 'delete' && e.code === '23503')
    return "It can't be deleted because other records still use it (for example schedules, sections or students). Remove or reassign those first, or archive it instead."
  if (action === 'delete' && e.code === '42501')
    return 'You do not have permission to delete this record.'
  if (e.code === '23505')
    return e.message.includes('one_active_semester')
      ? 'Another semester is already active. Deactivate it first.'
      : 'That value already exists (duplicate).'
  if (e.code === '23503') return 'This record is referenced by other records.'
  if (e.code === '23514') return 'A value is outside the allowed range.'
  if (e.code === '42501') return 'You do not have permission to do that.'
  return e.message
}
