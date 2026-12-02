// Sends users to pages that match their account role.
import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import type { Role } from "../types/database";

// Receives a role and returns that role's home path.
export const homeFor = (role: Role) => `/${role}`;

// Receives the required role and returns its content or redirects the user.
export default function RoleRoute({ role }: { role: Role }) {
  const { profile } = useAuth();
  if (!profile) return <Navigate to="/login" replace />;
  if (profile.role !== role) return <Navigate to={homeFor(profile.role)} replace />;
  return <Outlet />;
}
