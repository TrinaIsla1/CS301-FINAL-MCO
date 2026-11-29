import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import type { Role } from "../types/database";

export const homeFor = (role: Role) => `/${role}`;

export default function RoleRoute({ role }: { role: Role }) {
  const { profile, needsLinking, signOut, refresh } = useAuth();
  if (!profile) return <Navigate to="/login" replace />;
  if (profile.role !== role) return <Navigate to={homeFor(profile.role)} replace />;
  if (role === "student" && needsLinking) {
    return (
      <div className="mx-auto mt-24 max-w-md rounded-xl bg-white p-6 text-center shadow">
        <h1 className="text-lg font-semibold">We couldn't verify your student record</h1>
        <p className="mt-2 text-sm text-slate-600">
          Your email is verified, but it could not be matched to an eligible roster entry. Please contact the registrar or an administrator.
        </p>
        <div className="mt-4 flex justify-center gap-2">
          <button onClick={() => void refresh()} className="rounded-lg bg-navy-700 px-4 py-2 text-sm text-white">Try again</button>
          <button onClick={signOut} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Sign out</button>
        </div>
      </div>
    );
  }
  return <Outlet />;
}
