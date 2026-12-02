// Shares the current session, profile, and sign-in actions across the app.
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";
import { getProfile, logout } from "../services/authService";
import type { Profile } from "../types/database";

interface AuthState {
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  /** true when the profile could not be loaded because of an error (network etc.), not because it is missing */
  loadError: boolean;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState | undefined>(undefined);

// Receives child components and provides authentication state to them.
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const loadedFor = useRef<string | null>(null);
  const loadSeq = useRef(0);   // a slower, older load must not overwrite a newer one

  // Receives a session and loads its profile without allowing old requests to replace newer results.
  const load = useCallback(async (s: Session | null) => {
    const seq = ++loadSeq.current;
    if (!s) { loadedFor.current = null; setProfile(null); setLoadError(false); return; }
    try {
      const p = await getProfile(s.user.id);
      if (seq !== loadSeq.current) return;
      loadedFor.current = s.user.id;
      setProfile(p);
      setLoadError(false);
    } catch (e) {
      console.error("Failed to load profile", e);
      if (seq === loadSeq.current) setLoadError(true);
    }
  }, []);

  useEffect(() => {
    // Load the saved session and listen for later authentication changes.
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session);
      await load(data.session);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === "INITIAL_SESSION" || event === "TOKEN_REFRESHED" || event === "USER_UPDATED") return;
      // supabase-js re-emits SIGNED_IN on tab refocus: skip when this user is already loaded
      if (event === "SIGNED_IN" && s && loadedFor.current === s.user.id) return;
      // never await Supabase calls directly inside this callback (can deadlock the client)
      setTimeout(() => void load(s), 0);
    });
    return () => sub.subscription.unsubscribe();
  }, [load]);

  const value: AuthState = {
    session, profile, loading, loadError,
    refresh: () => load(session),
    signOut: async () => { await logout(); },
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// Takes no arguments and returns shared authentication state or throws outside its provider.
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
