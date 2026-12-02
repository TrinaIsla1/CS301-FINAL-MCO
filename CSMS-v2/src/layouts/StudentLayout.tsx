// Defines the student navigation and shared dashboard layout.
import { CalendarClock, LayoutDashboard, UserCircle } from "lucide-react";
import DashboardLayout from "./DashboardLayout";
import type { NavItem } from "../components/navigation/Sidebar";

const nav: NavItem[] = [
  { to: "/student", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/student/schedule", label: "My Schedule", icon: CalendarClock },
  { to: "/student/profile", label: "My Profile", icon: UserCircle },
];

// Takes no props and returns the student dashboard layout.
export default function StudentLayout() {
  return <DashboardLayout roleLabel="Student" nav={nav} />;
}
