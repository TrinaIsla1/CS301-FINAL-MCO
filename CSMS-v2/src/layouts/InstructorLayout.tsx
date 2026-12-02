// Defines the instructor navigation and shared dashboard layout.
import { CalendarClock, ClipboardList, LayoutDashboard, UserCircle } from "lucide-react";
import DashboardLayout from "./DashboardLayout";
import type { NavItem } from "../components/navigation/Sidebar";

const nav: NavItem[] = [
  { to: "/instructor", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/instructor/schedule", label: "My Schedule", icon: CalendarClock },
  { to: "/instructor/sections", label: "My Subjects & Sections", icon: ClipboardList },
  { to: "/instructor/profile", label: "My Profile", icon: UserCircle },
];

// Takes no props and returns the instructor dashboard layout.
export default function InstructorLayout() {
  return <DashboardLayout roleLabel="Instructor" nav={nav} />;
}
