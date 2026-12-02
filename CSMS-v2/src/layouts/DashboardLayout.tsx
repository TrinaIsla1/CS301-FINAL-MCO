import { useEffect, useRef, useState, type MouseEvent } from "react";
import { Outlet } from "react-router-dom";
import { CalendarDays, LogOut } from "lucide-react";
import Sidebar, { type NavItem } from "../components/navigation/Sidebar";
import { useAuth } from "../hooks/useAuth";

/** Slim icon rail on every screen size. Mouse: hover widens it. Touch: the first tap widens it (showing the
 *  labels), the next tap picks a tab; tapping anywhere else folds it back. It floats over the page, so the content never jumps. */
export default function DashboardLayout({ roleLabel, nav }: { roleLabel: string; nav: NavItem[] }) {
  const { profile, session, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const rail = useRef<HTMLElement>(null);
  const pointer = useRef<string>("mouse");
  const touch = () => pointer.current === "touch" || pointer.current === "pen";

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!rail.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  // Collapsed rail + finger: just open it, don't follow the link yet.
  const onClickCapture = (e: MouseEvent) => {
    if (!open && touch()) { e.preventDefault(); e.stopPropagation(); setOpen(true); }
  };

  return (
    <div className="min-h-screen">
      <aside
        ref={rail}
        onPointerDownCapture={(e) => { pointer.current = e.pointerType; }}
        onMouseEnter={() => { if (!touch()) setOpen(true); }}
        onMouseLeave={() => { if (!touch()) setOpen(false); }}
        onClickCapture={onClickCapture}
        className={`no-print fixed inset-y-0 left-0 z-40 flex flex-col overflow-hidden bg-navy-900 text-white shadow-xl transition-[width] duration-200 ${open ? "w-64" : "w-16"}`}
      >
        <div className="flex items-center gap-4 whitespace-nowrap px-[22px] py-5">
          <CalendarDays className="h-5 w-5 shrink-0 text-teal-400" />
          <div>
            <div className="text-sm font-semibold leading-tight">Class Schedule</div>
            <div className="text-xs text-navy-100">{roleLabel}</div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto overflow-x-hidden">
          <Sidebar items={nav} onNavigate={() => { if (touch()) setOpen(false); }} />
        </div>

        <div className="border-t border-navy-700 px-2 py-3 text-xs text-navy-100">
          <div className={`mb-2 whitespace-nowrap px-[14px] transition-opacity ${open ? "opacity-100" : "opacity-0"}`}>
            <div className="truncate font-medium text-white">{profile?.full_name || session?.user.email}</div>
            <div className="truncate">{session?.user.email}</div>
          </div>
          <button onClick={signOut} title="Sign out" aria-label="Sign out"
            className="flex w-full items-center gap-4 whitespace-nowrap rounded-lg px-[14px] py-2.5 text-sm font-medium text-navy-100 hover:bg-navy-700">
            <LogOut className="h-5 w-5 shrink-0" /> <span>Sign out</span>
          </button>
        </div>
      </aside>

      <div className="min-w-0 pl-16 print:pl-0">
        <main className="p-4 md:p-8"><Outlet /></main>
      </div>
    </div>
  );
}
