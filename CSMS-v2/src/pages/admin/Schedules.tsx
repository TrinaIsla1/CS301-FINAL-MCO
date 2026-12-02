// Lets administrators view, validate, add, edit, and archive class schedules.
import { useEffect, useMemo, useState, type ChangeEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Archive,
  ArchiveRestore,
  CalendarDays,
  List,
  Pencil,
  Plus,
} from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useSemesters } from '../../hooks/useSchedule'
import {
  createSchedule,
  listSchedules,
  setScheduleActive,
  updateSchedule,
  type ScheduleInput,
} from '../../services/scheduleService'
import {
  findConflicts,
  validateBasic,
  validateRules,
} from '../../utils/scheduleValidation'
import {
  DAYS,
  dayName,
  formatTime,
  SCHOOL_END,
  SCHOOL_START,
  toMinutes,
} from '../../utils/timeUtils'
import WeeklyTimetable from '../../components/schedule/WeeklyTimetable'
import Alert from '../../components/ui/Alert'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Modal from '../../components/ui/Modal'
import PageHeader from '../../components/ui/PageHeader'
import Spinner from '../../components/ui/Spinner'
import { inputCls, labelCls } from '../../components/forms/inputStyles'

const EMPTY = {
  subject_id: '',
  instructor_id: '',
  section_id: '',
  room_id: '',
  day_of_week: 1,
  start_time: '08:00',
  end_time: '09:30',
}

// Schedules must start and end on a 30-minute step (e.g. 1:00, 1:30, 2:00).
const INTERVAL_MINUTES = 30
// Every allowed start/end time from school start to school end, in 30-minute steps, as "HH:MM".
const TIME_OPTIONS = Array.from(
  {
    length:
      Math.floor(
        (toMinutes(SCHOOL_END) - toMinutes(SCHOOL_START)) / INTERVAL_MINUTES,
      ) + 1,
  },
  (_, i) => {
    const minute = toMinutes(SCHOOL_START) + i * INTERVAL_MINUTES
    return `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`
  },
)
// Receives the current form value and returns the 30-minute choices, keeping the current value if it is off the grid.
const timeChoices = (current: string) =>
  TIME_OPTIONS.includes(current)
    ? TIME_OPTIONS
    : [...TIME_OPTIONS, current].sort((a, b) => toMinutes(a) - toMinutes(b))

// Receives a section record and returns its program, year, and section label.
const sectionLabel = (s: any) =>
  `${s.programs?.program_code} ${s.year_levels?.year_number}-${s.section_name}`

// Receives a table and select query; returns a query for its lookup records.
function useLookup(table: string, select: string) {
  return useQuery({
    queryKey: ['lookup', table, select],
    queryFn: async () => {
      const { data, error } = await supabase.from(table).select(select)
      if (error) throw error
      return (data ?? []) as any[]
    },
  })
}

// Takes no props and returns schedule filters, a timetable/list, and the edit form.
export default function Schedules() {
  const qc = useQueryClient()
  const semesters = useSemesters()
  const subjects = useLookup(
    'subjects',
    'id, subject_code, subject_name, required_room_type, program_id, year_level_id, is_active',
  )
  const instructors = useLookup('instructors', 'id, full_name, is_active')
  const sections = useLookup(
    'sections',
    'id, section_name, is_active, program_id, year_level_id, programs(program_code), year_levels(year_number)',
  )
  const rooms = useLookup(
    'rooms',
    'id, room_code, room_name, room_type, is_active',
  )

  const [semesterId, setSemesterId] = useState('')
  const [view, setView] = useState<'list' | 'grid'>('list')
  const [fInstructor, setFInstructor] = useState('')
  const [fRoom, setFRoom] = useState('')
  const [fSection, setFSection] = useState('')
  const [showArchived, setShowArchived] = useState(false)
  const [editing, setEditing] = useState<any | 'new' | null>(null)
  const [form, setForm] = useState<typeof EMPTY>(EMPTY)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!semesterId && semesters.data?.length)
      setSemesterId(
        (semesters.data.find((s) => s.is_active) ?? semesters.data[0]).id,
      )
  }, [semesters.data, semesterId])

  const schedules = useQuery({
    queryKey: ['schedules', semesterId],
    enabled: !!semesterId,
    queryFn: () => listSchedules(semesterId),
  })

  const rows = useMemo(
    () =>
      (schedules.data ?? []).filter(
        (r) =>
          (showArchived || r.is_active) &&
          (!fInstructor || r.instructor_id === fInstructor) &&
          (!fRoom || r.room_id === fRoom) &&
          (!fSection || r.section_id === fSection),
      ),
    [schedules.data, showArchived, fInstructor, fRoom, fSection],
  )

  const save = useMutation({
    mutationFn: async () => {
      const input: ScheduleInput = {
        ...form,
        day_of_week: Number(form.day_of_week),
        semester_id: semesterId,
      }
      // Check required fields, subject rules, and overlaps before writing to the database.
      const basic = validateBasic(input)
      if (basic) throw new Error(basic)

      // Reject times that are not on a 30-minute step (e.g. 1:15).
      if (
        [input.start_time, input.end_time].some(
          (t) => toMinutes(t) % INTERVAL_MINUTES !== 0,
        )
      )
        throw new Error(
          'Start and end times must be in 30-minute steps (e.g. 1:00, 1:30, 2:00).',
        )

      const subject = subjects.data?.find((s) => s.id === input.subject_id)
      const section = sections.data?.find((s) => s.id === input.section_id)
      const room = rooms.data?.find((r) => r.id === input.room_id)

      const ruleError = validateRules({ subject, section, room })
      if (ruleError) throw new Error(ruleError)

      const conflicts = findConflicts(
        { ...input, id: editing !== 'new' ? editing.id : undefined },
        schedules.data ?? [],
      )
      if (conflicts.length)
        throw new Error([...new Set(conflicts.map((c) => c.message))].join(' '))

      if (editing === 'new') await createSchedule(input)
      else await updateSchedule(editing.id, input)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['schedules'] })
      setEditing(null)
    },
    onError: (e: Error) => setError(e.message),
  })

  const toggle = useMutation({
    mutationFn: (r: any) => setScheduleActive(r.id, !r.is_active),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['schedules'] }),
    onError: (e: Error) => alert(e.message),
  })

  // Receives a schedule or the new-record marker and loads its values into the form.
  const openForm = (row: any | 'new') => {
    setError('')
    setForm(
      row === 'new'
        ? { ...EMPTY }
        : {
            subject_id: row.subject_id,
            instructor_id: row.instructor_id,
            section_id: row.section_id,
            room_id: row.room_id,
            day_of_week: row.day_of_week,
            start_time: row.start_time.slice(0, 5),
            end_time: row.end_time.slice(0, 5),
          },
    )
    setEditing(row)
  }

  // Keeps active choices and the current value available while editing an archived record.
  const active = (list?: any[], keep?: string) =>
    (list ?? []).filter((x) => x.is_active !== false || x.id === keep)
  // Receives a form field name and returns a change handler that updates that field.
  const set =
    (k: keyof typeof EMPTY) =>
    (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setForm({ ...form, [k]: e.target.value } as typeof EMPTY)

  // Converts active schedule records into the fields used by timetable cards.
  const timetableItems = rows
    .filter((r) => r.is_active)
    .map((r) => ({
      id: r.id,
      day_of_week: r.day_of_week,
      start_time: r.start_time,
      end_time: r.end_time,
      title: r.subjects?.subject_code,
      subtitle: `${r.instructors?.full_name} · ${r.rooms?.room_code}`,
      detail: sectionLabel(r.sections),
    }))

  return (
    <div>
      <PageHeader
        title="Schedules"
        subtitle="Conflicts for instructors, rooms and sections are blocked by the app and by the database."
        actions={
          <Button onClick={() => openForm('new')} disabled={!semesterId}>
            <Plus className="h-4 w-4" /> Add schedule
          </Button>
        }
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <select
          className={inputCls}
          value={semesterId}
          onChange={(e) => setSemesterId(e.target.value)}
          aria-label="Semester"
        >
          {(semesters.data ?? []).map((s) => (
            <option key={s.id} value={s.id}>
              {s.academic_year} · {s.semester_name}
              {s.is_active ? ' (active)' : ''}
            </option>
          ))}
        </select>
        <select
          className={inputCls}
          value={fSection}
          onChange={(e) => setFSection(e.target.value)}
          aria-label="Section"
        >
          <option value="">All sections</option>
          {(sections.data ?? []).map((s) => (
            <option key={s.id} value={s.id}>
              {sectionLabel(s)}
            </option>
          ))}
        </select>
        <select
          className={inputCls}
          value={fInstructor}
          onChange={(e) => setFInstructor(e.target.value)}
          aria-label="Instructor"
        >
          <option value="">All instructors</option>
          {(instructors.data ?? []).map((i) => (
            <option key={i.id} value={i.id}>
              {i.full_name}
            </option>
          ))}
        </select>
        <select
          className={inputCls}
          value={fRoom}
          onChange={(e) => setFRoom(e.target.value)}
          aria-label="Room"
        >
          <option value="">All rooms</option>
          {(rooms.data ?? []).map((r) => (
            <option key={r.id} value={r.id}>
              {r.room_code}
            </option>
          ))}
        </select>
      </div>

      <div className="mb-3 flex items-center justify-between">
        <div className="inline-flex overflow-hidden rounded-lg border border-slate-300 bg-white text-sm">
          <button
            onClick={() => setView('list')}
            className={`flex items-center gap-1 px-3 py-1.5 ${view === 'list' ? 'bg-navy-700 text-white' : ''}`}
          >
            <List className="h-4 w-4" /> List
          </button>
          <button
            onClick={() => setView('grid')}
            className={`flex items-center gap-1 px-3 py-1.5 ${view === 'grid' ? 'bg-navy-700 text-white' : ''}`}
          >
            <CalendarDays className="h-4 w-4" /> Timetable
          </button>
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <input
            type="checkbox"
            checked={showArchived}
            onChange={(e) => setShowArchived(e.target.checked)}
          />{' '}
          Show archived
        </label>
      </div>

      {schedules.isLoading || semesters.isLoading ? (
        <Spinner />
      ) : schedules.error ? (
        <Alert>{(schedules.error as Error).message}</Alert>
      ) : view === 'grid' ? (
        <WeeklyTimetable
          variant="admin"
          items={timetableItems}
          onSelect={(id) => openForm(rows.find((r) => r.id === id))}
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2">Day</th>
                <th className="px-4 py-2">Time</th>
                <th className="px-4 py-2">Subject</th>
                <th className="px-4 py-2">Section</th>
                <th className="px-4 py-2">Instructor</th>
                <th className="px-4 py-2">Room</th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    No schedules found.
                  </td>
                </tr>
              )}
              {rows.map((r) => (
                <tr
                  key={r.id}
                  className={`border-t border-slate-100 ${r.is_active ? '' : 'opacity-60'}`}
                >
                  <td className="px-4 py-2">{dayName(r.day_of_week)}</td>
                  <td className="whitespace-nowrap px-4 py-2">
                    {formatTime(r.start_time)} – {formatTime(r.end_time)}
                  </td>
                  <td className="px-4 py-2">
                    <span className="font-medium">
                      {r.subjects?.subject_code}
                    </span>{' '}
                    {r.subjects?.subject_name}
                  </td>
                  <td className="px-4 py-2">{sectionLabel(r.sections)}</td>
                  <td className="px-4 py-2">{r.instructors?.full_name}</td>
                  <td className="px-4 py-2">
                    {r.rooms?.room_code}{' '}
                    {!r.is_active && <Badge tone="gray">Archived</Badge>}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2 text-right">
                    <button
                      onClick={() => openForm(r)}
                      className="rounded p-1.5 text-slate-500 hover:bg-slate-100"
                      aria-label="Edit"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => toggle.mutate(r)}
                      className="rounded p-1.5 text-slate-500 hover:bg-slate-100"
                      aria-label={r.is_active ? 'Archive' : 'Restore'}
                    >
                      {r.is_active ? (
                        <Archive className="h-4 w-4" />
                      ) : (
                        <ArchiveRestore className="h-4 w-4" />
                      )}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <Modal
          title={editing === 'new' ? 'Add schedule' : 'Edit schedule'}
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
            <div>
              <label className={labelCls}>Subject *</label>
              <select
                className={inputCls}
                value={form.subject_id}
                onChange={set('subject_id')}
              >
                <option value="">Select…</option>
                {active(subjects.data, form.subject_id).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.subject_code} – {s.subject_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Section *</label>
              <select
                className={inputCls}
                value={form.section_id}
                onChange={set('section_id')}
              >
                <option value="">Select…</option>
                {active(sections.data, form.section_id).map((s) => (
                  <option key={s.id} value={s.id}>
                    {sectionLabel(s)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Instructor *</label>
              <select
                className={inputCls}
                value={form.instructor_id}
                onChange={set('instructor_id')}
              >
                <option value="">Select…</option>
                {active(instructors.data, form.instructor_id).map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.full_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Room *</label>
              <select
                className={inputCls}
                value={form.room_id}
                onChange={set('room_id')}
              >
                <option value="">Select…</option>
                {active(rooms.data, form.room_id).map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.room_code} – {r.room_name} ({r.room_type})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className={labelCls}>Day *</label>
                <select
                  className={inputCls}
                  value={form.day_of_week}
                  onChange={set('day_of_week')}
                >
                  {DAYS.map((d, i) => (
                    <option key={d} value={i + 1}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Start *</label>
                <select
                  className={inputCls}
                  value={form.start_time}
                  onChange={set('start_time')}
                >
                  {timeChoices(form.start_time).map((t) => (
                    <option key={t} value={t}>
                      {formatTime(t)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>End *</label>
                <select
                  className={inputCls}
                  value={form.end_time}
                  onChange={set('end_time')}
                >
                  {timeChoices(form.end_time).map((t) => (
                    <option key={t} value={t}>
                      {formatTime(t)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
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
    </div>
  )
}
