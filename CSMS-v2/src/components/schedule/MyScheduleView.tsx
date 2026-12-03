// Loads and displays the schedule grid, list, filters, and print view.
import { useEffect, useMemo, useState } from 'react'
import { CalendarDays, List, Printer } from 'lucide-react'
import { useStudentRecord } from '../../hooks/useProfile'
import { useMySchedule, useSemesters } from '../../hooks/useSchedule'
import type { ScheduleRow, Semester } from '../../types/database'
import Alert from '../ui/Alert'
import Button from '../ui/Button'
import PageHeader from '../ui/PageHeader'
import Spinner from '../ui/Spinner'
import { inputCls } from '../forms/inputStyles'
import ScheduleList from './ScheduleList'
import WeeklyTimetable from './WeeklyTimetable'

// Receives an optional semester and CSS class; returns student details for the printed schedule.
function StudentPrintMetadata({
  semester,
  className,
}: {
  semester?: Semester
  className: string
}) {
  const { data: student } = useStudentRecord()
  const program = student?.programs
  const year = student?.year_levels
  const sectionName = student?.sections?.section_name
  const section =
    program?.program_code && year?.year_number != null && sectionName
      ? `${program.program_code}-${year.year_number}${sectionName}`
      : null
  const metadata = [
    program?.program_code && program.program_name
      ? `${program.program_code} - ${program.program_name}`
      : null,
    year?.year_name,
    section ? `Section ${section}` : null,
    semester
      ? `${semester.semester_name}, S.Y. ${semester.academic_year}`
      : null,
  ].filter(Boolean)

  return metadata.length ? (
    <p className={className}>{metadata.join(' | ')}</p>
  ) : null
}

/** Shared by the instructor and student "My Schedule" pages. The server (my_schedule RPC + RLS) decides what is visible.
 *  Instructors see their WHOLE week by default and can narrow it to one program / year level / section. */
// Receives the user role and returns the matching schedule view and print layout.
export default function MyScheduleView({
  role,
}: {
  role: 'instructor' | 'student'
}) {
  const semesters = useSemesters()
  const [semesterId, setSemesterId] = useState<string | undefined>()
  const [view, setView] = useState<'grid' | 'list'>('grid')
  const [program, setProgram] = useState('')
  const [year, setYear] = useState('')
  const [section, setSection] = useState('')

  useEffect(() => {
    const pageTitle = document.title
    const clearPrintTitle = () => {
      document.title = ''
    }
    const restorePrintTitle = () => {
      document.title = pageTitle
    }
    window.addEventListener('beforeprint', clearPrintTitle)
    window.addEventListener('afterprint', restorePrintTitle)
    return () => {
      window.removeEventListener('beforeprint', clearPrintTitle)
      window.removeEventListener('afterprint', restorePrintTitle)
      document.title = pageTitle
    }
  }, [])

  useEffect(() => {
    if (!semesterId && semesters.data?.length)
      setSemesterId(
        (semesters.data.find((s) => s.is_active) ?? semesters.data[0]).id,
      )
  }, [semesters.data, semesterId])

  const schedule = useMySchedule(semesterId)
  const selectedSemester = semesters.data?.find(
    (semester) => semester.id === semesterId,
  )
  const all: ScheduleRow[] = schedule.data ?? []

  // cascading filter options, derived only from the instructor's own classes
  const programs = useMemo(
    () => [...new Set(all.map((r) => r.program_code))].sort(),
    [all],
  )
  const years = useMemo(
    () =>
      [
        ...new Set(
          all
            .filter((r) => !program || r.program_code === program)
            .map((r) => r.year_number),
        ),
      ].sort((a, b) => a - b),
    [all, program],
  )
  const sections = useMemo(() => {
    const m = new Map<string, string>()
    all
      .filter(
        (r) =>
          (!program || r.program_code === program) &&
          (!year || String(r.year_number) === year),
      )
      .forEach((r) =>
        m.set(
          r.section_id,
          `${r.program_code} ${r.year_number}-${r.section_name}`,
        ),
      )
    return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1]))
  }, [all, program, year])

  const rows =
    role === 'student'
      ? all
      : all.filter(
          (r) =>
            (!program || r.program_code === program) &&
            (!year || String(r.year_number) === year) &&
            (!section || r.section_id === section),
        )
  const filtered = role === 'instructor' && (program || year || section)

  // Converts schedule records into the fields used by the timetable cards.
  const items = rows.map((r) => ({
    id: r.id,
    day_of_week: r.day_of_week,
    start_time: r.start_time,
    end_time: r.end_time,
    title: r.subject_code,
    subtitle:
      role === 'student'
        ? r.instructor_name
        : `${r.program_code} ${r.year_number}-${r.section_name}`,
    detail: `${r.room_code}`,
  }))

  // Takes no arguments and clears all instructor schedule filters.
  const clear = () => {
    setProgram('')
    setYear('')
    setSection('')
  }

  return (
    <div>
      <div>
        <PageHeader
          title="My Schedule"
          subtitle={
            role === 'instructor'
              ? filtered
                ? `Filtered: ${rows.length} of ${all.length} class meetings`
                : `Full weekly schedule · ${all.length} class meetings`
              : 'Weekly timetable'
          }
          actions={
            <>
              <select
                className={`${inputCls} w-auto`}
                value={semesterId ?? ''}
                onChange={(e) => {
                  setSemesterId(e.target.value)
                  clear()
                }}
                aria-label="Semester"
              >
                {(semesters.data ?? []).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.academic_year} · {s.semester_name}
                  </option>
                ))}
              </select>
              <div className="inline-flex overflow-hidden rounded-lg border border-slate-300 bg-white text-sm">
                <button
                  onClick={() => setView('grid')}
                  className={`px-3 py-2 ${view === 'grid' ? 'bg-navy-700 text-white' : ''}`}
                  aria-label="Timetable view"
                >
                  <CalendarDays className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setView('list')}
                  className={`px-3 py-2 ${view === 'list' ? 'bg-navy-700 text-white' : ''}`}
                  aria-label="List view"
                >
                  <List className="h-4 w-4" />
                </button>
              </div>
              <Button variant="secondary" onClick={() => window.print()}>
                <Printer className="h-4 w-4" /> Print
              </Button>
            </>
          }
        />

        {role === 'student' && (
          <StudentPrintMetadata
            semester={selectedSemester}
            className="no-print mb-4 text-sm text-slate-600"
          />
        )}

        {/* Heading shown on paper only (the on-screen header is hidden when printing) */}
        <div className="mb-3 hidden print:block">
          <h1 className="text-lg font-bold text-slate-900">My Schedule</h1>
          {role === 'student' && (
            <StudentPrintMetadata
              semester={selectedSemester}
              className="text-xs text-slate-600"
            />
          )}
        </div>

        {role === 'instructor' && all.length > 0 && (
          <div className="no-print mb-4 flex flex-wrap items-center gap-3">
            <select
              className={`${inputCls} w-auto`}
              value={program}
              onChange={(e) => {
                setProgram(e.target.value)
                setYear('')
                setSection('')
              }}
              aria-label="Program"
            >
              <option value="">All programs</option>
              {programs.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <select
              className={`${inputCls} w-auto`}
              value={year}
              onChange={(e) => {
                setYear(e.target.value)
                setSection('')
              }}
              aria-label="Year level"
            >
              <option value="">All year levels</option>
              {years.map((y) => (
                <option key={y} value={y}>
                  Year {y}
                </option>
              ))}
            </select>
            <select
              className={`${inputCls} w-auto`}
              value={section}
              onChange={(e) => setSection(e.target.value)}
              aria-label="Section"
            >
              <option value="">All sections</option>
              {sections.map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
            {filtered && (
              <button
                onClick={clear}
                className="text-sm text-teal-700 hover:underline"
              >
                Show my whole week
              </button>
            )}
          </div>
        )}

        {schedule.isLoading ? (
          <Spinner />
        ) : schedule.error ? (
          <Alert>{(schedule.error as Error).message}</Alert>
        ) : (
          <>
            {/* One timetable only. In list view it stays hidden on screen but is still what gets printed. */}
            <div
              className={`print:break-inside-avoid ${view === 'grid' ? '' : 'hidden print:block'}`}
            >
              <WeeklyTimetable items={items} />
            </div>
            {view === 'list' && (
              <div className="print:hidden">
                <ScheduleList
                  rows={rows}
                  showInstructor={role === 'student'}
                  showSection={role === 'instructor'}
                />
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
