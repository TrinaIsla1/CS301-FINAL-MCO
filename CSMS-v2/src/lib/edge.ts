import { supabase } from "./supabase";

/** Calls an Edge Function (the signed-in user's token is sent automatically) and turns a JSON
 *  `{ error }` response into a readable Error message instead of raw HTTP/JSON text. */
export async function invokeEdge<T>(fn: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke(fn, { body });
  if (!error) return data as T;
  let message = error.message; // e.g. "Failed to send a request to the Edge Function"
  const res = (error as { context?: Response }).context;
  if (res && typeof res.text === "function") {
    const raw = await res.text().catch(() => "");
    try {
      const parsed = JSON.parse(raw) as { error?: unknown };
      message = typeof parsed.error === "string" && parsed.error ? parsed.error : `HTTP ${res.status}: ${raw}`;
    } catch {
      message = `HTTP ${res.status}: ${raw || message}`;
    }
  }
  throw new Error(message);
}
