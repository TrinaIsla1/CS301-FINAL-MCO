// Renders the application's navigation links with optional labels.
import { NavLink } from "react-router-dom";
import type { LucideIcon } from "lucide-react";

export interface NavItem { to: string; label: string; icon: LucideIcon; end?: boolean }

/** Every item keeps its icon in the same spot; the label simply gets revealed when the rail widens. */
// Receives navigation items, expanded state, and an optional click callback; returns the sidebar links.
export default function Sidebar({ items, expanded, onNavigate }: { items: NavItem[]; expanded: boolean; onNavigate?: () => void }) {
  return (
    <nav className="flex flex-col gap-1 px-2 py-3">
      {items.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to} to={to} end={end} onClick={onNavigate} title={label} aria-label={label}
          className={({ isActive }) =>
            `flex items-center gap-4 whitespace-nowrap rounded-lg px-[14px] py-2.5 text-sm font-medium transition ${
              isActive ? "bg-teal-600 text-white" : "text-navy-100 hover:bg-navy-700"}`}
        >
          <Icon className="h-5 w-5 shrink-0" />
          <span className={`transition-opacity duration-200 ${expanded ? "opacity-100" : "opacity-0"}`}>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
