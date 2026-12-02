// Shows the student's academic summary and today's classes.
import { useStudentRecord } from "../../hooks/useProfile";
import { useMySchedule } from "../../hooks/useSchedule";
import { useAuth } from "../../hooks/useAuth";
import PageHeader from "../../components/ui/PageHeader";
import Spinner from "../../components/ui/Spinner";
import TodayClasses from "../../components/shared/TodayClasses";

// Takes no props and returns the student dashboard.
export default function Dashboard() {
  const { profile } = useAuth();
  const rec = useStudentRecord();
  const sched = useMySchedule();
  if (rec.isLoading || sched.isLoading) return <Spinner />;
  const r = rec.data;

  return (
    <div className="space-y-6">
      <PageHeader title={`Welcome, ${profile?.full_name || "student"}`}
        subtitle={r ? `${r.programs?.program_code} · ${r.year_levels?.year_name} · Section ${r.sections?.section_name}` : undefined} />
      <TodayClasses rows={sched.data ?? []} role="student" />
    </div>
  );
}
