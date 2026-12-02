// Sends sign-in, sign-out, account update, and profile requests to Supabase.
import { supabase } from '../lib/supabase'
import type { Profile } from '../types/database'

// Receives email and password; returns the signed-in session data or throws an error.
export async function login(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
  if (error) throw error
  return data
}

// Takes no arguments and signs out the current user.
export async function logout() {
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

// Receives a new password and saves it to the current user's account.
export async function updatePassword(password: string) {
  const { error } = await supabase.auth.updateUser({ password })
  if (error) throw error
}

/** Change your own sign-in email (no verification step: you are already signed in). */
// Receives the new email, updates it, and refreshes the current session.
export async function changeEmail(newEmail: string) {
  const { error } = await supabase.rpc('change_my_email', { p_email: newEmail })
  if (error) throw error
  await supabase.auth.refreshSession()   // pull the new email into the session
}

// Receives a user ID and returns its profile, or null when no profile exists.
export async function getProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle()
  if (error) throw error
  return data as Profile | null
}
