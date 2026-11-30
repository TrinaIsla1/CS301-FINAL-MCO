import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import Spinner from "../components/ui/Spinner";
import ForcePasswordChange from "../pages/auth/ForcePasswordChange";

/** UI guard only. Real enforcement is Row Level Security in the database. */
export default function ProtectedRoute() {
  const { session, profile, loading, loadError, refresh, signOut } = useAuth();
  if (loading) return <Spinner full />;
  if (!session) return <Navigate to="/login" replace />;

  // Could not reach the server: offer a retry instead of claiming the account is unavailable.
  if (!profile && loadError) {
    return (
      <div className="mx-auto mt-24 max-w-md rounded-xl bg-white p-6 text-center shadow">
        <h1 className="text-lg font-semibold">Couldn't load your account</h1>
        <p className="mt-2 text-sm text-slate-600">There was a problem reaching the server. Check your connection and try again.</p>
        <div className="mt-4 flex justify-center gap-2">
          <button onClick={() => void refresh()} className="rounded-lg bg-navy-700 px-4 py-2 text-sm text-white">Try again</button>
          <button onClick={signOut} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Sign out</button>
        </div>
      </div>
    );
  }

  if (!profile || !profile.is_active) {
    return (
      <div className="mx-auto mt-24 max-w-md rounded-xl bg-white p-6 text-center shadow">
        <h1 className="text-lg font-semibold">Account unavailable</h1>
        <p className="mt-2 text-sm text-slate-600">Your account is inactive or not set up yet. Please contact an administrator.</p>
        <button onClick={signOut} className="mt-4 rounded-lg bg-navy-700 px-4 py-2 text-sm text-white">Sign out</button>
      </div>
    );
  }
  // Admin-issued temporary password: the person must choose their own before using the app.
  if (profile.must_change_password) return <ForcePasswordChange />;
  return <Outlet />;
}
