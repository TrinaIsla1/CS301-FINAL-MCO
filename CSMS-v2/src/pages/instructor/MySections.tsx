import { useMySchedule } from "../../hooks/useSchedule";
import PageHeader from "../../components/ui/PageHeader";
import Spinner from "../../components/ui/Spinner";

export default function MySections() {
  const { data, isLoading } = useMySchedule();
  if (isLoading) return <Spinner />;
  const rows = data ?? [];
  const subjects = [...new Map(rows.map((r) => [r.subject_code, `${r.subject_code} · ${r.subject_name} (${r.units} units)`])).values()];
  const sections = [...new Set(rows.map((r) => `${r.program_code} ${r.year_number}-${r.section_name}`))];

  const box = (title: string, items: string[]) => (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <h2 className="mb-2 font-semibold text-navy-900">{title} ({items.length})</h2>
      {items.length === 0 ? <p className="text-sm text-slate-500">None assigned.</p> : <ul className="space-y-1 text-sm">{items.map((i) => <li key={i}>{i}</li>)}</ul>}
    </div>
  );
  return (
    <div>
      <PageHeader title="My Subjects & Sections" subtitle="Based on your schedule for the active semester." />
      <div className="grid gap-4 md:grid-cols-2">{box("Subjects", subjects)}{box("Sections", sections)}</div>
    </div>
  );
}
