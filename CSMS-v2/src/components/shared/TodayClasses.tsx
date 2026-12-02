// Shows today's classes and the next class for a student or instructor.
import { isoWeekday, formatTime, toMinutes } from "../../utils/timeUtils";
import type { ScheduleRow } from "../../types/database";

// Receives schedule rows and the user's role; returns today's class list and next-class summary.
export default function TodayClasses({ rows, role }: { rows: ScheduleRow[]; role: "instructor" | "student" }) {
  const today = isoWeekday();
  const now = new Date().getHours() * 60 + new Date().getMinutes();
  // Keep today's rows and find the first class that has not started yet.
  const list = rows.filter((r) => r.day_of_week === today);
  const next = list.find((r) => toMinutes(r.start_time) > now);

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="rounded-xl border border-slate-200 bg-white p-4 lg:col-span-2">
        <h2 className="mb-2 font-semibold text-navy-900">Today's classes</h2>
        {list.length === 0 ? <p className="text-sm text-slate-500">No classes today.</p> : list.map((r) => (
          <div key={r.id} className="flex flex-wrap justify-between gap-2 border-b border-slate-100 py-2 text-sm last:border-0">
            <span><b>{r.subject_code}</b> · {r.subject_name}</span>
            <span className="text-slate-500">{formatTime(r.start_time)}–{formatTime(r.end_time)} · {r.room_code}{role === "instructor" ? ` · ${r.program_code} ${r.year_number}-${r.section_name}` : ""}</span>
          </div>
        ))}
      </div>
      <div className="rounded-xl border border-teal-200 bg-teal-50 p-4">
        <h2 className="mb-2 font-semibold text-navy-900">Up next today</h2>
        {next ? (
          <div className="text-sm"><div className="font-semibold">{next.subject_code}</div><div>{next.subject_name}</div>
            <div className="mt-1 text-slate-600">{formatTime(next.start_time)} · {next.room_code}</div></div>
        ) : <p className="text-sm text-slate-500">Nothing else today.</p>}
      </div>
    </div>
  );
}
