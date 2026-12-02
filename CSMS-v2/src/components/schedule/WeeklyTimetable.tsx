// Builds weekly timetable grids and positions each class in its time slots.
import type { TimetableItem } from '../../types/schedule'
import {
  DAYS,
  formatTime,
  SCHOOL_END,
  SCHOOL_START,
  toMinutes,
} from '../../utils/timeUtils'

const PX_PER_HOUR = 56
const COLORS = [
  'bg-teal-50 border-teal-500',
  'bg-green-50 border-green-500',
  'bg-green-50 border-green-500',
  'bg-amber-50 border-amber-500',
  'bg-rose-50 border-rose-500',
]

// Receives a class label and returns its stable color class.
function colorFor(key: string) {
  let h = 0
  // Hash the label so the same class keeps the same color.
  for (const c of key) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return COLORS[h % COLORS.length]
}

/** Places overlapping classes side by side instead of on top of each other.
 *  Items are grouped into clusters of transitively-overlapping classes; inside a cluster each item gets the first free column. */
// Receives one day's classes and returns their side-by-side columns and overlap groups.
function layoutDay(items: TimetableItem[]) {
  const sorted = [...items].sort(
    (a, b) =>
      toMinutes(a.start_time) - toMinutes(b.start_time) ||
      toMinutes(a.end_time) - toMinutes(b.end_time),
  )
  const placements = new Map<string, { col: number; cols: number }>()
  const clusters: {
    cols: number
    items: { item: TimetableItem; col: number }[]
  }[] = []
  let cluster: { item: TimetableItem; col: number }[] = []
  let clusterEnd = -1
  const flush = () => {
    if (!cluster.length) return
    const cols = cluster.reduce((m, c) => Math.max(m, c.col + 1), 1)
    cluster.forEach((c) => placements.set(c.item.id, { col: c.col, cols }))
    clusters.push({ cols, items: [...cluster] })
    cluster = []
    clusterEnd = -1
  }
  for (const item of sorted) {
    // Start a new group when this class begins after the current group ends.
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
  return { placements, clusters }
}

// Receives timetable items and optional display settings; returns the weekly schedule as a React view.
export default function WeeklyTimetable({
  items,
  onSelect,
  variant,
}: {
  items: TimetableItem[]
  onSelect?: (id: string) => void
  variant?: 'admin' | 'my-schedule' | 'my-schedule-print'
}) {
  const adminSchedule = variant === 'admin'
  const mySchedule =
    variant === 'my-schedule' ||
    variant === 'my-schedule-print' ||
    adminSchedule
  const printSchedule = variant === 'my-schedule-print'
  const startMinute = mySchedule
    ? toMinutes(SCHOOL_START)
    : Math.min(
        7,
        ...items.map((i) => Math.floor(toMinutes(i.start_time) / 60)),
      ) * 60
  const endMinute = mySchedule
    ? toMinutes(SCHOOL_END)
    : Math.max(18, ...items.map((i) => Math.ceil(toMinutes(i.end_time) / 60))) *
      60
  const intervalMinutes = mySchedule ? 30 : 60
  const pxPerHour = mySchedule ? (printSchedule ? 44 : 72) : PX_PER_HOUR
  const timeGutterWidth = mySchedule ? 85 : 56
  const gridTimes = Array.from(
    {
      length:
        Math.floor((endMinute - startMinute) / intervalMinutes) +
        (mySchedule ? 1 : 0),
    },
    (_, i) => startMinute + i * intervalMinutes,
  )
  const showSunday = items.some((i) => i.day_of_week === 7)
  const days = mySchedule && !adminSchedule ? 5 : showSunday ? 7 : 6
  const gridTemplateColumns = `${timeGutterWidth}px repeat(${days}, ${printSchedule ? 'minmax(0, 1fr)' : '1fr'})`
  const height = ((endMinute - startMinute) / 60) * pxPerHour
  const gridLine = mySchedule ? 'border-slate-300' : 'border-slate-100'
  const myScheduleRowHeight = pxPerHour / 2

  return (
    <div
      className={`${
        mySchedule
          ? `${adminSchedule ? '' : 'my-schedule-print-timetable '}max-h-[70vh] overflow-auto`
          : 'overflow-x-auto'
      } rounded-xl border border-slate-200 bg-white`}
    >
      {mySchedule ? (
        <div
          className="grid min-w-[720px]"
          style={{
            gridTemplateColumns,
            gridTemplateRows: `40px repeat(${gridTimes.length - 1}, ${myScheduleRowHeight}px) ${myScheduleRowHeight}px`,
          }}
        >
          <div
            className={`sticky top-0 z-20 border-b border-r ${gridLine} bg-slate-50`}
            style={{ gridColumn: 1, gridRow: 1 }}
          />
          {DAYS.slice(0, days).map((day, index) => (
            <div
              key={day}
              className={`sticky top-0 z-20 border-l ${gridLine} bg-slate-50 py-2 text-center text-xs font-semibold text-slate-600`}
              style={{ gridColumn: index + 2, gridRow: 1 }}
            >
              {day}
            </div>
          ))}
          {gridTimes.slice(0, -1).map((minute, index) => (
            <div
              key={minute}
              className={`flex items-start justify-end border-b border-r ${gridLine} my-schedule-time-label whitespace-nowrap pr-2 pt-1 text-right text-xs font-normal leading-none text-slate-600`}
              style={{ gridColumn: 1, gridRow: index + 2 }}
            >
              {formatTime(
                `${Math.floor(minute / 60)}:${String(minute % 60).padStart(2, '0')}`,
              )}
            </div>
          ))}
          <div
            className={`flex items-start justify-end border-r ${gridLine} my-schedule-time-label whitespace-nowrap pr-2 pt-1 text-right text-xs font-normal leading-none text-slate-600`}
            style={{ gridColumn: 1, gridRow: gridTimes.length + 1 }}
          >
            {formatTime(
              `${Math.floor(endMinute / 60)}:${String(endMinute % 60).padStart(2, '0')}`,
            )}
          </div>
          {Array.from({ length: days }, (_, index) => index + 1).map((day) => {
            const dayItems = items.filter((item) => item.day_of_week === day)
            const place = layoutDay(dayItems)
            return (
              <div
                key={day}
                className={`relative grid min-w-0 border-l ${gridLine}`}
                style={{
                  gridColumn: day + 1,
                  gridRow: `2 / ${gridTimes.length + 1}`,
                  gridTemplateRows: `repeat(${gridTimes.length - 1}, ${myScheduleRowHeight}px)`,
                }}
              >
                {/* Grid lines: bottom layer (z-0) so class cards always paint above them. */}
                {gridTimes.map((minute, index) => (
                  <div
                    key={minute}
                    className={`pointer-events-none absolute inset-x-0 z-0 border-t ${gridLine}`}
                    style={{ top: index * myScheduleRowHeight }}
                  />
                ))}
                {/* Card layer: positioned + z-10 so it sits above the grid lines. */}
                {place.clusters.map((cluster, clusterIndex) => (
                  <div
                    key={clusterIndex}
                    className="pointer-events-none relative z-10 grid min-w-0"
                    style={{
                      gridColumn: 1,
                      gridRow: '1 / -1',
                      gridTemplateRows: `repeat(${gridTimes.length - 1}, ${myScheduleRowHeight}px)`,
                      gridTemplateColumns: `repeat(${cluster.cols}, minmax(0, 1fr))`,
                    }}
                  >
                    {cluster.items.map(({ item, col }) => {
                      // Convert the meeting start and duration into timetable row positions.
                      const startRow = Math.round(
                        (toMinutes(item.start_time) - startMinute) /
                          intervalMinutes,
                      )
                      // The card covers every row from its start-time row through the row labeled with its end time
                      // (e.g. 1:00 PM to 4:00 PM fills the 1:00 PM ... 4:00 PM rows), clamped to the grid.
                      const rowSpan =
                        Math.round(
                          (toMinutes(item.end_time) -
                            toMinutes(item.start_time)) /
                            intervalMinutes,
                        ) + 1
                      const rowStart = startRow + 1
                      const rowEnd = Math.min(
                        rowStart + rowSpan,
                        gridTimes.length,
                      )
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onSelect?.(item.id)}
                          className={`pointer-events-auto min-h-0 min-w-0 overflow-hidden rounded-md border-l-4 p-1.5 text-left text-[11px] leading-tight my-schedule-print-card flex flex-col justify-center ${colorFor(item.title)} ${onSelect ? 'cursor-pointer hover:shadow' : 'cursor-default'}`}
                          style={{
                            gridColumn: col + 1,
                            gridRowStart: rowStart,
                            gridRowEnd: rowEnd,
                            height: '100%',
                            margin: '0 2px',
                          }}
                          title={`${item.title} ${formatTime(item.start_time)}–${formatTime(item.end_time)}`}
                        >
                          <div className="font-semibold text-slate-800">
                            {item.title}
                          </div>
                          {item.subtitle && (
                            <div className="truncate text-slate-600">
                              {item.subtitle}
                            </div>
                          )}
                          {item.detail && (
                            <div className="truncate text-slate-500">
                              {item.detail}
                            </div>
                          )}
                          <div className="text-slate-500">
                            {formatTime(item.start_time)}–
                            {formatTime(item.end_time)}
                          </div>
                        </button>
                      )
                    })}
                  </div>
                ))}
              </div>
            )
          })}
          {Array.from({ length: days }, (_, index) => index + 1).map((day) => (
            <div
              key={`footer-${day}`}
              className={`border-l ${gridLine}`}
              style={{ gridColumn: day + 1, gridRow: gridTimes.length + 1 }}
            />
          ))}
        </div>
      ) : (
        <div className="min-w-[720px]">
          <div
            className={`grid border-b ${gridLine} bg-slate-50 text-center text-xs font-semibold text-slate-600`}
            style={{ gridTemplateColumns }}
          >
            <div />
            {DAYS.slice(0, days).map((day) => (
              <div key={day} className={`py-2 ${gridLine}`}>
                {day}
              </div>
            ))}
          </div>
          <div className="grid" style={{ gridTemplateColumns }}>
            <div
              className="grid"
              style={{
                height,
                gridTemplateRows: `repeat(${gridTimes.length - 1}, ${pxPerHour}px) 0px`,
              }}
            >
              {gridTimes.map((minute) => (
                <div
                  key={minute}
                  className="min-h-0 pr-2 pt-px text-right text-[11px] text-slate-400"
                >
                  {formatTime(
                    `${Math.floor(minute / 60)}:${String(minute % 60).padStart(2, '0')}`,
                  )}
                </div>
              ))}
            </div>
            {Array.from({ length: days }, (_, index) => index + 1).map(
              (day) => (
                <div
                  key={day}
                  className={`relative border-l ${gridLine}`}
                  style={{ height }}
                >
                  {gridTimes.map((minute) => (
                    <div
                      key={minute}
                      className={`absolute inset-x-0 border-t ${gridLine}`}
                      style={{ top: ((minute - startMinute) / 60) * pxPerHour }}
                    />
                  ))}
                  {(() => {
                    const dayItems = items.filter(
                      (item) => item.day_of_week === day,
                    )
                    const place = layoutDay(dayItems)
                    return dayItems.map((item) => {
                      const { col, cols } = place.placements.get(item.id) ?? {
                        col: 0,
                        cols: 1,
                      }
                      // Convert the meeting's time range to pixel coordinates for the non-student grid.
                      const top =
                        ((toMinutes(item.start_time) - startMinute) / 60) *
                        pxPerHour
                      const itemHeight =
                        ((toMinutes(item.end_time) -
                          toMinutes(item.start_time)) /
                          60) *
                        pxPerHour
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onSelect?.(item.id)}
                          className={`absolute overflow-hidden rounded-md border-l-4 p-1.5 text-left text-[11px] leading-tight ${colorFor(item.title)} ${onSelect ? 'cursor-pointer hover:shadow' : 'cursor-default'}`}
                          style={{
                            top,
                            height: Math.max(itemHeight - 2, 24),
                            left: `calc(${(col / cols) * 100}% + 2px)`,
                            width: `calc(${100 / cols}% - 4px)`,
                          }}
                          title={`${item.title} ${formatTime(item.start_time)}–${formatTime(item.end_time)}`}
                        >
                          <div className="font-semibold text-slate-800">
                            {item.title}
                          </div>
                          {item.subtitle && (
                            <div className="truncate text-slate-600">
                              {item.subtitle}
                            </div>
                          )}
                          {item.detail && (
                            <div className="truncate text-slate-500">
                              {item.detail}
                            </div>
                          )}
                          <div className="text-slate-500">
                            {formatTime(item.start_time)}–
                            {formatTime(item.end_time)}
                          </div>
                        </button>
                      )
                    })
                  })()}
                </div>
              ),
            )}
          </div>
        </div>
      )}
    </div>
  )
}
