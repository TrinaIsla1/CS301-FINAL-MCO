// Reads Supabase settings and creates the shared database client.
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

if (!supabaseUrl || !supabaseKey) {
  throw new Error("Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY. Copy .env.example to .env and fill them in.");
}

// Frontend-safe (publishable/anon) key only. Row Level Security protects the data.
export const supabase = createClient(supabaseUrl, supabaseKey);
