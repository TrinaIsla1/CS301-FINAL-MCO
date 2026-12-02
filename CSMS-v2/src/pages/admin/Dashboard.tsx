// Summarizes active records, recent schedules, and weekly resource use.
import { useQuery } from "@tanstack/react-query";
import { BookOpen, Building2, CalendarClock, GraduationCap, Users } from "lucide-react";
import { supabase } from "../../lib/supabase";
import PageHeader from "../../components/ui/PageHeader";
import Spinner from "../../components/ui/Spinner";
import { dayName, formatTime, toMinutes } from "../../utils/timeUtils";

// Receives a table and optional query filter; returns its matching row count.
async function count(table: string, filter?: (q: any) => any) {
  let q: any = supabase.from(table).select("id", { count: "exact", head: true });
  if (filter) q = filter(q);
  const { count, error } = await q;
  if (error) throw error;
  return count ?? 0;
}

// Takes no props and returns the administrator's statistics dashboard.
export default function Dashboard() {
  const stats = useQuery({
    queryKey: ["admin-stats"],
    queryFn: async () => {
      const semester = (await supabase.from("semesters").select("*").eq("is_active", true).maybeSingle()).data;
      const [students, registered, instructors, subjects, rooms, schedules] = await Promise.all([
        count("student_records", (q) => q.eq("is_active", true)),
        count("student_records", (q) => q.not("auth_user_id", "is", null)),
        count("instructors", (q) => q.eq("is_active", true)),
        count("subjects", (q) => q.eq("is_active", true)),
        count("rooms", (q) => q.eq("is_active", true)),
        semester ? count("schedules", (q) => q.eq("semester_id", semester.id).eq("is_active", true)) : Promise.resolve(0),
      ]);
      const recent = semester
        ? ((await supabase.from("schedules").select("id, day_of_week, start_time, end_time, subjects(subject_code), instructors(full_name), rooms(room_code)")
            .eq("semester_id", semester.id).eq("is_active", true).order("created_at", { ascending: false }).limit(5)).data ?? []) as any[]
        : [];
      const all = semester
        ? ((await supabase.from("schedules").select("start_time, end_time, instructors(full_name), rooms(room_code)")
            .eq("semester_id", semester.id).eq("is_active", true)).data ?? []) as any[]
        : [];
      // Groups scheduled hours by instructor or room and returns the busiest eight.
      const tally = (key: (r: any) => string | undefined) => {
        const m = new Map<string, number>();
        all.forEach((r) => { const k = key(r); if (k) m.set(k, (m.get(k) ?? 0) + (toMinutes(r.end_time) - toMinutes(r.start_time)) / 60); });
        return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
      };
      const workload = tally((r) => r.instructors?.full_name);
      const utilization = tally((r) => r.rooms?.room_code);
      return { semester, students, registered, instructors, subjects, rooms, schedules, recent, workload, utilization };
    },
  });

  if (stats.isLoading) return <Spinner />;
  const d = stats.data!;
  const cards = [
    { label: "Active students", value: d.students, sub: `${d.registered} registered`, icon: GraduationCap },
    { label: "Instructors", value: d.instructors, icon: Users },
    { label: "Subjects", value: d.subjects, icon: BookOpen },
    { label: "Rooms", value: d.rooms, icon: Building2 },
    { label: "Schedules this semester", value: d.schedules, icon: CalendarClock },
  ];

  return (
    <div>
      <PageHeader title="Dashboard" subtitle={d.semester ? `Active semester: ${d.semester.academic_year} · ${d.semester.semester_name}` : "No active semester – create one under Semesters."} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {cards.map(({ label, value, sub, icon: Icon }) => (
          <div key={label} className="rounded-xl border border-slate-200 bg-white p-4">
            <Icon className="h-5 w-5 text-teal-600" />
            <div className="mt-2 text-2xl font-semibold text-navy-900">{value}</div>
            <div className="text-sm text-slate-500">{label}</div>
            {sub && <div className="text-xs text-slate-400">{sub}</div>}
          </div>
        ))}
      </div>
      <h2 className="mb-2 mt-8 text-lg font-semibold text-navy-900">Recently added schedules</h2>
      <div className="rounded-xl border border-slate-200 bg-white">
        {d.recent.length === 0 ? <p className="p-5 text-sm text-slate-500">Nothing yet.</p> : d.recent.map((r) => (
          <div key={r.id} className="flex flex-wrap justify-between gap-2 border-b border-slate-100 px-4 py-3 text-sm last:border-0">
            <span><b>{r.subjects?.subject_code}</b> · {r.instructors?.full_name}</span>
            <span className="text-slate-500">{dayName(r.day_of_week)} {formatTime(r.start_time)}–{formatTime(r.end_time)} · {r.rooms?.room_code}</span>
          </div>
        ))}
      </div>
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {([["Instructor workload (hours/week)", d.workload], ["Room utilization (hours/week)", d.utilization]] as const).map(([title, list]) => (
          <div key={title} className="rounded-xl border border-slate-200 bg-white p-4">
            <h2 className="mb-2 font-semibold text-navy-900">{title}</h2>
            {list.length === 0 ? <p className="text-sm text-slate-500">No data yet.</p> : list.map(([name, hrs]) => (
              <div key={name} className="flex justify-between border-b border-slate-100 py-1.5 text-sm last:border-0"><span>{name}</span><span className="text-slate-500">{hrs.toFixed(1)} h</span></div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
