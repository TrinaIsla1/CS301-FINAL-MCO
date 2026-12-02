// Displays short status text using the color for its status type.
// Receives a tone and text; returns a styled status badge.
export default function Badge({ tone, children }: { tone: "green" | "gray" | "amber" | "blue"; children: string }) {
  const cls = {
    green: "bg-emerald-50 text-emerald-700",
    gray: "bg-slate-100 text-slate-600",
    amber: "bg-amber-50 text-amber-700",
    blue: "bg-green-50 text-green-700",
  }[tone];
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${cls}`}>{children}</span>;
}
