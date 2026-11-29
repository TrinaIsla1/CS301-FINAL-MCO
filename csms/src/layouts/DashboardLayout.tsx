import { useState } from "react";
import { Outlet } from "react-router-dom";
import { CalendarDays, LogOut, Menu } from "lucide-react";
import Sidebar, { type NavItem } from "../components/navigation/Sidebar";
import { useAuth } from "../hooks/useAuth";

export default function DashboardLayout({ roleLabel, nav }: { roleLabel: string; nav: NavItem[] }) {
  const { profile, session, signOut } = useAuth();
  const [open, setOpen] = useState(false);

  const sidebar = (
    <div className="flex h-full flex-col bg-navy-900">
      <div className="flex items-center gap-2 px-5 py-5 text-white">
        <CalendarDays className="h-6 w-6 text-teal-400" />
        <div>
          <div className="text-sm font-semibold leading-tight">Class Schedule</div>
          <div className="text-xs text-navy-100">{roleLabel}</div>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto"><Sidebar items={nav} onNavigate={() => setOpen(false)} /></div>
      <div className="border-t border-navy-700 p-4 text-xs text-navy-100">
        <div className="truncate font-medium text-white">{profile?.full_name || session?.user.email}</div>
        <div className="truncate">{session?.user.email}</div>
        <button onClick={signOut} className="mt-3 flex items-center gap-2 text-sm text-navy-100 hover:text-white">
          <LogOut className="h-4 w-4" /> Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen">
      <aside className="no-print hidden w-64 shrink-0 md:block">
        <div className="fixed inset-y-0 w-64">{sidebar}</div>
      </aside>

      {open && (
        <div className="no-print fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-64">{sidebar}</div>
        </div>
      )}

      <div className="min-w-0 flex-1">
        <header className="no-print flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3 md:hidden">
          <button onClick={() => setOpen(true)} aria-label="Open menu"><Menu className="h-6 w-6 text-navy-900" /></button>
          <span className="font-semibold text-navy-900">Class Schedule</span>
        </header>
        <main className="p-4 md:p-8"><Outlet /></main>
      </div>
    </div>
  );
}
