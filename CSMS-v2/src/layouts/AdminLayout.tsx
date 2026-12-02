// Defines the administrator navigation and shared dashboard layout.
import { BookOpen, Building2, CalendarClock, CalendarRange, ClipboardList, GraduationCap, Layers, LayoutDashboard, UserCircle, UserCog, Users } from "lucide-react";
import DashboardLayout from "./DashboardLayout";
import type { NavItem } from "../components/navigation/Sidebar";

const nav: NavItem[] = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/admin/students", label: "Students", icon: GraduationCap },
  { to: "/admin/instructors", label: "Instructors", icon: Users },
  { to: "/admin/programs", label: "Programs & Years", icon: Layers },
  { to: "/admin/sections", label: "Sections", icon: ClipboardList },
  { to: "/admin/subjects", label: "Subjects", icon: BookOpen },
  { to: "/admin/rooms", label: "Rooms", icon: Building2 },
  { to: "/admin/semesters", label: "Semesters", icon: CalendarRange },
  { to: "/admin/schedules", label: "Schedules", icon: CalendarClock },
  { to: "/admin/accounts", label: "Accounts", icon: UserCog },
  { to: "/admin/profile", label: "My Account", icon: UserCircle },
];

// Takes no props and returns the administrator dashboard layout.
export default function AdminLayout() {
  return <DashboardLayout roleLabel="Administrator" nav={nav} showSidebarToggle />;
}
