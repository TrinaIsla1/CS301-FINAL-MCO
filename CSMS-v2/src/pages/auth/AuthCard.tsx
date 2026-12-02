// Provides the shared panel layout for authentication pages.
import type { ReactNode } from "react";
import { CalendarDays } from "lucide-react";

// Receives a title, optional subtitle, and page content; returns the auth panel.
export default function AuthCard({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-navy-900 to-navy-700 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-7 shadow-xl">
        <div className="mb-5 flex items-center gap-2 text-navy-900">
          <CalendarDays className="h-7 w-7 text-teal-600" />
          <span className="text-sm font-semibold">Class Schedule Management System</span>
        </div>
        <h1 className="text-2xl font-semibold text-navy-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
        <div className="mt-5">{children}</div>
      </div>
    </div>
  );
}
