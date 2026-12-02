import { supabase } from '../lib/supabase'
import type { Profile } from '../types/database'

export async function login(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
  if (error) throw error
  return data
}

export async function logout() {
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

export async function updatePassword(password: string) {
  const { error } = await supabase.auth.updateUser({ password })
  if (error) throw error
}

/** Change your own sign-in email (no verification step: you are already signed in). */
export async function changeEmail(newEmail: string) {
  const { error } = await supabase.rpc('change_my_email', { p_email: newEmail })
  if (error) throw error
  await supabase.auth.refreshSession()   // pull the new email into the session
}

export async function getProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle()
  if (error) throw error
  return data as Profile | null
}
