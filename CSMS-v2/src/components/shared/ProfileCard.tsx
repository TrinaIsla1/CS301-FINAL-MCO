// Displays a titled list of profile details.
// Receives a title and label/value rows; returns a formatted profile card.
export default function ProfileCard({ title, rows }: { title: string; rows: [string, string | null | undefined][] }) {
  return (
    <div className="max-w-xl rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="mb-3 text-lg font-semibold text-navy-900">{title}</h2>
      <dl className="divide-y divide-slate-100 text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 py-2"><dt className="text-slate-500">{k}</dt><dd className="text-right font-medium">{v || "—"}</dd></div>
        ))}
      </dl>
    </div>
  );
}
