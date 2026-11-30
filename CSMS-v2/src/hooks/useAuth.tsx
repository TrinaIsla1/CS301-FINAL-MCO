import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { startedInRecovery, supabase } from "../lib/supabase";
import { getProfile, hasLinkedStudentRecord, linkInstructor, linkStudent, logout } from "../services/authService";
import type { Profile } from "../types/database";

interface AuthState {
  session: Session | null;
  profile: Profile | null;
  /** true when a verified student account has no roster record linked yet */
  needsLinking: boolean;
  loading: boolean;
  /** true when the profile could not be loaded because of an error (network etc.), not because it is missing */
  loadError: boolean;
  /** true while the user arrived through a password-recovery link and has not chosen a new password yet */
  recovery: boolean;
  clearRecovery: () => void;
  /** re-load the profile and retry roster / instructor linking */
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [needsLinking, setNeedsLinking] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [recovery, setRecovery] = useState(startedInRecovery);

  /** user id whose profile is loaded, and whether linking was already attempted for them this page session */
  const loadedFor = useRef<string | null>(null);
  const linkTried = useRef<string | null>(null);
  /** each load gets a number; a slower, older load must not overwrite a newer one (e.g. stale must_change_password) */
  const loadSeq = useRef(0);

  const load = useCallback(async (s: Session | null, forceLink = false) => {
    const seq = ++loadSeq.current;
    if (!s) {
      loadedFor.current = null; linkTried.current = null;
      setProfile(null); setNeedsLinking(false); setLoadError(false);
      return;
    }
    try {
      let p = await getProfile(s.user.id);
      let unlinked = false;
      if (p?.role === "student" && p.is_active && !(await hasLinkedStudentRecord(s.user.id))) {
        // Only hit the linking RPCs once per sign-in (they are not free); `refresh()` forces a retry.
        if (forceLink || linkTried.current !== s.user.id) {
          linkTried.current = s.user.id;
          // 1) instructor pre-created by an admin with this email?
          if (await linkInstructor()) {
            p = await getProfile(s.user.id);
          } else {
            // 2) student roster claim using the number captured at registration
            const sn = s.user.user_metadata?.student_number as string | undefined;
            unlinked = !(sn && (await linkStudent(sn)));
          }
        } else {
          unlinked = true;
        }
      }
      if (seq !== loadSeq.current) return;   // superseded by a newer load
      loadedFor.current = s.user.id;
      setProfile(p);
      setNeedsLinking(unlinked);
      setLoadError(false);
    } catch (e) {
      // A transient failure must not look like "account unavailable": keep whatever we already had.
      console.error("Failed to load profile", e);
      if (seq === loadSeq.current) setLoadError(true);
    }
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session);
      await load(data.session);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
      if (event === "SIGNED_OUT") setRecovery(false);
      // getSession() above already handles the initial load; token refreshes change nothing we show.
      if (event === "INITIAL_SESSION" || event === "TOKEN_REFRESHED") return;
      // supabase-js re-emits SIGNED_IN on tab refocus: skip when we already loaded this very user.
      if (event === "SIGNED_IN" && s && loadedFor.current === s.user.id) return;
      // never await Supabase calls directly inside this callback (can deadlock the client)
      setTimeout(() => void load(s), 0);
    });
    return () => sub.subscription.unsubscribe();
  }, [load]);

  const value: AuthState = {
    session, profile, needsLinking, loading, loadError, recovery,
    clearRecovery: () => setRecovery(false),
    refresh: () => load(session, true),
    signOut: async () => { await logout(); },
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
