// Displays a message with an error, success, or information style.
import type { ReactNode } from "react";

// Receives a message, its type, and its content; returns a styled alert.
export default function Alert({ kind = "error", children }: { kind?: "error" | "success" | "info"; children: ReactNode }) {
  const cls = { error: "bg-red-50 text-red-700", success: "bg-emerald-50 text-emerald-700", info: "bg-green-50 text-green-700" }[kind];
  return <div role="alert" className={`rounded-lg px-3 py-2 text-sm ${cls}`}>{children}</div>;
}
