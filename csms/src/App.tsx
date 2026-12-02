import { Navigate, Route, Routes } from "react-router-dom";
import ProtectedRoute from "./routes/ProtectedRoute";
import RoleRoute, { homeFor } from "./routes/RoleRoute";
import { useAuth } from "./hooks/useAuth";
import Spinner from "./components/ui/Spinner";

import AdminLayout from "./layouts/AdminLayout";
import InstructorLayout from "./layouts/InstructorLayout";
import StudentLayout from "./layouts/StudentLayout";

import Login from "./pages/auth/Login";
import StudentRegister from "./pages/auth/StudentRegister";
import VerifyEmail from "./pages/auth/VerifyEmail";
import ResetPassword from "./pages/auth/ResetPassword";

import AdminDashboard from "./pages/admin/Dashboard";
import Students from "./pages/admin/Students";
import Instructors from "./pages/admin/Instructors";
import Programs from "./pages/admin/Programs";
import Sections from "./pages/admin/Sections";
import Subjects from "./pages/admin/Subjects";
import Rooms from "./pages/admin/Rooms";
import Semesters from "./pages/admin/Semesters";
import Schedules from "./pages/admin/Schedules";
import Accounts from "./pages/admin/Accounts";
import AuditLogs from "./pages/admin/AuditLogs";

import InstructorDashboard from "./pages/instructor/Dashboard";
import InstructorSchedule from "./pages/instructor/MySchedule";
import MySections from "./pages/instructor/MySections";
import InstructorProfile from "./pages/instructor/MyProfile";

import StudentDashboard from "./pages/student/Dashboard";
import StudentSchedule from "./pages/student/MySchedule";
import StudentProfile from "./pages/student/MyProfile";

function HomeRedirect() {
  const { session, profile, loading } = useAuth();
  if (loading) return <Spinner full />;
  if (!session || !profile) return <Navigate to="/login" replace />;
  return <Navigate to={homeFor(profile.role)} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<StudentRegister />} />
      <Route path="/verify" element={<VerifyEmail />} />
      <Route path="/reset-password" element={<ResetPassword />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<RoleRoute role="admin" />}>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminDashboard />} />
            <Route path="students" element={<Students />} />
            <Route path="instructors" element={<Instructors />} />
            <Route path="programs" element={<Programs />} />
            <Route path="sections" element={<Sections />} />
            <Route path="subjects" element={<Subjects />} />
            <Route path="rooms" element={<Rooms />} />
            <Route path="semesters" element={<Semesters />} />
            <Route path="schedules" element={<Schedules />} />
            <Route path="accounts" element={<Accounts />} />
            <Route path="audit-logs" element={<AuditLogs />} />
          </Route>
        </Route>

        <Route element={<RoleRoute role="instructor" />}>
          <Route path="/instructor" element={<InstructorLayout />}>
            <Route index element={<InstructorDashboard />} />
            <Route path="schedule" element={<InstructorSchedule />} />
            <Route path="sections" element={<MySections />} />
            <Route path="profile" element={<InstructorProfile />} />
          </Route>
        </Route>

        <Route element={<RoleRoute role="student" />}>
          <Route path="/student" element={<StudentLayout />}>
            <Route index element={<StudentDashboard />} />
            <Route path="schedule" element={<StudentSchedule />} />
            <Route path="profile" element={<StudentProfile />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<HomeRedirect />} />
    </Routes>
  );
}
