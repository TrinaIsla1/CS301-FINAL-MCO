// Draws a weekly timetable on a 30-minute grid: every row is one half-hour slot, every class card
// starts on the line of its start time and ends on the line of its end time.
import type { TimetableItem } from '../../types/schedule'
import {
  DAYS,
  SCHOOL_START,
  formatTime,
  toMinutes,
} from '../../utils/timeUtils'

export type TimetableVariant = 'admin' | 'my-schedule' | 'my-schedule-print'

/** Minutes covered by one grid row. Classes are scheduled in steps of this size. */
const SLOT = 30
/** The grid always shows at least this range; it grows when a class falls outside it. */
const MIN_START = toMinutes(SCHOOL_START)
const MIN_END = 18 * 60
/** Height of one 30-minute row in pixels (the printed version is tighter so a week fits on one page). */
const ROW_PX: Record<TimetableVariant, number> = {
  admin: 30,
  'my-schedule': 30,
  'my-schedule-print': 22,
}
/** Height of one line of text inside a class card. */
const LINE_PX = 13

const COLORS = [
  'bg-teal-50 border-teal-500',
  'bg-green-50 border-green-500',
  'bg-amber-50 border-amber-500',
  'bg-rose-50 border-rose-500',
  'bg-sky-50 border-sky-500',
]

// Receives a key (the subject code) and returns the same card colour every time.
function colorFor(key: string) {
  let h = 0
  for (const c of key) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return COLORS[h % COLORS.length]
}

// Receives minutes since midnight and returns a time label such as "1:30 PM".
const labelFor = (minutes: number) =>
  formatTime(
    `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`,
  )

/** Places overlapping classes side by side instead of on top of each other.
 *  Items are grouped into clusters of transitively-overlapping classes; inside a cluster each item gets the first free column. */
function layoutDay(
  items: TimetableItem[],
): Map<string, { col: number; cols: number }> {
  const sorted = [...items].sort(
    (a, b) =>
      toMinutes(a.start_time) - toMinutes(b.start_time) ||
      toMinutes(a.end_time) - toMinutes(b.end_time),
  )
  const out = new Map<string, { col: number; cols: number }>()
  let cluster: { item: TimetableItem; col: number }[] = []
  let clusterEnd = -1
  const flush = () => {
    const cols = cluster.reduce((m, c) => Math.max(m, c.col + 1), 1)
    cluster.forEach((c) => out.set(c.item.id, { col: c.col, cols }))
    cluster = []
    clusterEnd = -1
  }
  for (const item of sorted) {
    const start = toMinutes(item.start_time),
      end = toMinutes(item.end_time)
    if (cluster.length && start >= clusterEnd) flush()
    let col = 0
    while (
      cluster.some((c) => c.col === col && toMinutes(c.item.end_time) > start)
    )
      col++
    cluster.push({ item, col })
    clusterEnd = Math.max(clusterEnd, end)
  }
  flush()
  return out
}

// Receives the classes to draw and returns the Monday-to-Sunday grid.
export default function WeeklyTimetable({
  items,
  onSelect,
  variant = 'admin',
}: {
  items: TimetableItem[]
  onSelect?: (id: string) => void
  variant?: TimetableVariant
}) {
  const rowPx = ROW_PX[variant]

  // Whole-slot range of the grid: the usual school day, widened if a class starts earlier or ends later.
  const startMin =
    Math.floor(
      Math.min(MIN_START, ...items.map((i) => toMinutes(i.start_time))) / SLOT,
    ) * SLOT
  const endMin =
    Math.ceil(
      Math.max(MIN_END, ...items.map((i) => toMinutes(i.end_time))) / SLOT,
    ) * SLOT
  const slots = Array.from(
    { length: (endMin - startMin) / SLOT },
    (_, i) => startMin + i * SLOT,
  )
  const height = slots.length * rowPx

  const showSunday = items.some((i) => i.day_of_week === 7)
  // On screen Sunday only appears when there is a Sunday class; on paper the full Monday-Sunday week is always printed.
  const cols = showSunday
    ? 'grid-cols-[64px_repeat(7,1fr)]'
    : 'grid-cols-[64px_repeat(6,1fr)] print:grid-cols-[64px_repeat(7,1fr)]'
  const hideSunday = (day: number) =>
    day === 7 && !showSunday ? 'hidden print:block' : ''

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white print:overflow-visible">
      <div className="min-w-[760px] print:min-w-0">
        <div
          className={`grid ${cols} border-b border-slate-200 bg-slate-50 text-center text-xs font-semibold text-slate-600`}
        >
          <div className="py-2 text-[11px] font-medium text-slate-400">
            Time
          </div>
          {DAYS.map((d, i) => (
            <div
              key={d}
              className={`border-l border-slate-200 py-2 ${hideSunday(i + 1)}`}
            >
              {d}
            </div>
          ))}
        </div>

        <div className={`grid ${cols}`}>
          {/* Time column: each label sits on the line where its 30-minute row begins. */}
          <div className="relative" style={{ height }}>
            {slots.map((m, i) => {
              const onHour = m % 60 === 0
              return (
                <div
                  key={m}
                  className={`absolute inset-x-0 border-t pr-2 pt-0.5 text-right leading-none ${
                    onHour
                      ? 'border-slate-300 text-[11px] font-medium text-slate-600'
                      : 'border-slate-100 text-[10px] text-slate-400'
                  }`}
                  style={{ top: i * rowPx, height: rowPx }}
                >
                  {labelFor(m)}
                </div>
              )
            })}
          </div>

          {Array.from({ length: 7 }, (_, d) => d + 1).map((day) => {
            const dayItems = items.filter((i) => i.day_of_week === day)
            const place = layoutDay(dayItems)
            return (
              <div
                key={day}
                className={`relative border-l border-slate-200 ${hideSunday(day)}`}
                style={{ height }}
              >
                {slots.map((m, i) => (
                  <div
                    key={m}
                    className={`absolute inset-x-0 border-t ${
                      m % 60 === 0
                        ? 'border-slate-300'
                        : 'border-dashed border-slate-100'
                    }`}
                    style={{ top: i * rowPx }}
                  />
                ))}

                {dayItems.map((i) => {
                  const { col, cols: colCount } = place.get(i.id) ?? {
                    col: 0,
                    cols: 1,
                  }
                  const start = toMinutes(i.start_time)
                  const end = toMinutes(i.end_time)
                  // Top edge = start-time line, bottom edge = end-time line (1px inset keeps the grid lines visible).
                  const top = ((start - startMin) / SLOT) * rowPx + 1
                  const h = ((end - start) / SLOT) * rowPx - 2
                  const time = `${formatTime(i.start_time)}–${formatTime(i.end_time)}`
                  // Lines of text that fit in the card, most important first: the time is dropped first because the grid already shows it.
                  const lines = [i.title, i.subtitle, i.detail, time].filter(
                    Boolean,
                  ) as string[]
                  const fit = Math.max(1, Math.floor((h - 8) / LINE_PX))
                  return (
                    <button
                      key={i.id}
                      type="button"
                      onClick={() => onSelect?.(i.id)}
                      className={`absolute box-border overflow-hidden rounded-md border-l-4 px-1.5 py-1 text-left text-[11px] leading-[13px] ${colorFor(i.title)} ${onSelect ? 'cursor-pointer hover:shadow' : 'cursor-default'}`}
                      style={{
                        top,
                        height: h,
                        left: `calc(${(col / colCount) * 100}% + 2px)`,
                        width: `calc(${100 / colCount}% - 4px)`,
                      }}
                      title={[i.title, i.subtitle, i.detail, time]
                        .filter(Boolean)
                        .join(' · ')}
                    >
                      {lines.slice(0, fit).map((text, n) => (
                        <div
                          key={n}
                          className={`truncate ${
                            n === 0
                              ? 'font-semibold text-slate-800'
                              : text === time
                                ? 'text-slate-500'
                                : 'text-slate-600'
                          }`}
                        >
                          {text}
                        </div>
                      ))}
                    </button>
                  )
                })}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
