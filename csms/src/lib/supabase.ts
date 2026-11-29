import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

if (!supabaseUrl || !supabaseKey) {
  throw new Error("Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY. Copy .env.example to .env.local.");
}

/** True when the page was opened from a password-recovery email link. Captured before createClient()
 *  consumes the URL hash, so the reset page can't miss the PASSWORD_RECOVERY event. */
export const startedInRecovery =
  typeof window !== "undefined" && /type=recovery/.test(window.location.hash + window.location.search);

// Frontend-safe (publishable/anon) key only. Row Level Security protects the data.
export const supabase = createClient(supabaseUrl, supabaseKey);
