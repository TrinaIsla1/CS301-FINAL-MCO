// Displays schedule records in a table with optional instructor and section columns.
import type { ScheduleRow } from "../../types/database";
import { dayName, formatTime } from "../../utils/timeUtils";

// Receives schedule rows and column options; returns a table or an empty-state message.
export default function ScheduleList({ rows, showInstructor = true, showSection = false }: { rows: ScheduleRow[]; showInstructor?: boolean; showSection?: boolean }) {
  if (rows.length === 0) return <p className="rounded-xl bg-white p-6 text-center text-sm text-slate-500">No classes scheduled for this semester.</p>;
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase text-slate-500">
          <tr>
            <th className="px-4 py-2">Day</th><th className="px-4 py-2">Time</th><th className="px-4 py-2">Subject</th>
            {showSection && <th className="px-4 py-2">Section</th>}
            {showInstructor && <th className="px-4 py-2">Instructor</th>}
            <th className="px-4 py-2">Room</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-t border-slate-100">
              <td className="px-4 py-2">{dayName(r.day_of_week)}</td>
              <td className="whitespace-nowrap px-4 py-2">{formatTime(r.start_time)} – {formatTime(r.end_time)}</td>
              <td className="px-4 py-2"><span className="font-medium">{r.subject_code}</span> · {r.subject_name}</td>
              {showSection && <td className="px-4 py-2">{r.program_code} {r.year_number}-{r.section_name}</td>}
              {showInstructor && <td className="px-4 py-2">{r.instructor_name}</td>}
              <td className="px-4 py-2">{r.room_code}{r.building ? ` · ${r.building}` : ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
