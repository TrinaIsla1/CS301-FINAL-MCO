import type { TimetableItem } from "../../types/schedule";
import { DAYS, formatTime, toMinutes } from "../../utils/timeUtils";

const PX_PER_HOUR = 56;
const COLORS = ["bg-teal-50 border-teal-500", "bg-green-50 border-green-500", "bg-green-50 border-green-500", "bg-amber-50 border-amber-500", "bg-rose-50 border-rose-500"];

function colorFor(key: string) {
  let h = 0;
  for (const c of key) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return COLORS[h % COLORS.length];
}

/** Places overlapping classes side by side instead of on top of each other.
 *  Items are grouped into clusters of transitively-overlapping classes; inside a cluster each item gets the first free column. */
function layoutDay(items: TimetableItem[]): Map<string, { col: number; cols: number }> {
  const sorted = [...items].sort((a, b) => toMinutes(a.start_time) - toMinutes(b.start_time) || toMinutes(a.end_time) - toMinutes(b.end_time));
  const out = new Map<string, { col: number; cols: number }>();
  let cluster: { item: TimetableItem; col: number }[] = [];
  let clusterEnd = -1;
  const flush = () => {
    const cols = cluster.reduce((m, c) => Math.max(m, c.col + 1), 1);
    cluster.forEach((c) => out.set(c.item.id, { col: c.col, cols }));
    cluster = []; clusterEnd = -1;
  };
  for (const item of sorted) {
    const start = toMinutes(item.start_time), end = toMinutes(item.end_time);
    if (cluster.length && start >= clusterEnd) flush();
    let col = 0;
    while (cluster.some((c) => c.col === col && toMinutes(c.item.end_time) > start)) col++;
    cluster.push({ item, col });
    clusterEnd = Math.max(clusterEnd, end);
  }
  flush();
  return out;
}

export default function WeeklyTimetable({ items, onSelect }: { items: TimetableItem[]; onSelect?: (id: string) => void }) {
  const startHour = Math.min(7, ...items.map((i) => Math.floor(toMinutes(i.start_time) / 60)));
  const endHour = Math.max(18, ...items.map((i) => Math.ceil(toMinutes(i.end_time) / 60)));
  const hours = Array.from({ length: endHour - startHour }, (_, i) => startHour + i);
  const showSunday = items.some((i) => i.day_of_week === 7);
  const days = showSunday ? 7 : 6;
  const height = hours.length * PX_PER_HOUR;

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
      <div className="min-w-[720px]">
        <div className="grid border-b border-slate-200 bg-slate-50 text-center text-xs font-semibold text-slate-600"
             style={{ gridTemplateColumns: `56px repeat(${days}, 1fr)` }}>
          <div />
          {DAYS.slice(0, days).map((d) => <div key={d} className="py-2">{d}</div>)}
        </div>
        <div className="grid" style={{ gridTemplateColumns: `56px repeat(${days}, 1fr)` }}>
          <div className="relative" style={{ height }}>
            {hours.map((h, i) => (
              <div key={h} className="absolute right-2 -translate-y-1/2 text-[11px] text-slate-400" style={{ top: i * PX_PER_HOUR + 8 }}>
                {formatTime(`${h}:00`)}
              </div>
            ))}
          </div>
          {Array.from({ length: days }, (_, d) => d + 1).map((day) => (
            <div key={day} className="relative border-l border-slate-100" style={{ height }}>
              {hours.map((h, i) => <div key={h} className="absolute inset-x-0 border-t border-slate-100" style={{ top: i * PX_PER_HOUR }} />)}
              {(() => {
                const dayItems = items.filter((i) => i.day_of_week === day);
                const place = layoutDay(dayItems);
                return dayItems.map((i) => {
                const { col, cols } = place.get(i.id) ?? { col: 0, cols: 1 };
                const top = ((toMinutes(i.start_time) - startHour * 60) / 60) * PX_PER_HOUR;
                const h = ((toMinutes(i.end_time) - toMinutes(i.start_time)) / 60) * PX_PER_HOUR;
                return (
                  <button
                    key={i.id} type="button" onClick={() => onSelect?.(i.id)}
                    className={`absolute overflow-hidden rounded-md border-l-4 p-1.5 text-left text-[11px] leading-tight ${colorFor(i.title)} ${onSelect ? "cursor-pointer hover:shadow" : "cursor-default"}`}
                    style={{ top, height: Math.max(h - 2, 24), left: `calc(${(col / cols) * 100}% + 2px)`, width: `calc(${100 / cols}% - 4px)` }}
                    title={`${i.title} ${formatTime(i.start_time)}–${formatTime(i.end_time)}`}
                  >
                    <div className="font-semibold text-slate-800">{i.title}</div>
                    {i.subtitle && <div className="truncate text-slate-600">{i.subtitle}</div>}
                    {i.detail && <div className="truncate text-slate-500">{i.detail}</div>}
                    <div className="text-slate-500">{formatTime(i.start_time)}–{formatTime(i.end_time)}</div>
                  </button>
                );
                });
              })()}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
