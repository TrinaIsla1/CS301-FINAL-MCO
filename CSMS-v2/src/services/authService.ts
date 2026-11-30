import { supabase } from '../lib/supabase'
import type { Profile } from '../types/database'

export async function login(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  })
  if (error) throw error
  return data
}

export async function logout() {
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

export async function requestPasswordReset(email: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/reset-password`,
  })
  if (error) throw error
}

export async function updatePassword(password: string) {
  const { error } = await supabase.auth.updateUser({ password })
  if (error) throw error
}

/** Choose your own password (replacing the one an admin issued) and lift the "must change password" gate.
 *  Supabase rejects a new password that equals the current one, so the issued password cannot be kept. */
export async function changeInitialPassword(password: string) {
  await updatePassword(password)
  const { error } = await supabase.rpc('complete_password_change')
  if (error) throw error
}

export async function getProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle()
  if (error) throw error
  return data as Profile | null
}

export async function linkStudent(studentNumber: string): Promise<boolean> {
  const { error } = await supabase.rpc('link_student_record', {
    p_student_number: studentNumber,
  })
  return !error
}

export async function linkInstructor(): Promise<boolean> {
  const { data, error } = await supabase.rpc('link_instructor_account')
  return !error && data === true
}

export async function hasLinkedStudentRecord(userId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('student_records')
    .select('id')
    .eq('auth_user_id', userId)
    .maybeSingle()
  if (error) throw error // a network error must not look like "not linked" (load() treats a throw as a retryable load error)
  return !!data
}

/** Start an email change (students AND instructors). This is the ONLY point where email ownership is verified:
 *  Supabase sends a 6-digit code to the NEW address (see README: "Confirm email" must be ON and "Secure email change" OFF,
 *  otherwise a second confirmation is also required from the old address). The login email stays the old one until verified. */
export async function requestEmailChange(newEmail: string) {
  const { error } = await supabase.auth.updateUser({ email: newEmail })
  if (error) throw error
}

export async function verifyEmailChange(newEmail: string, token: string) {
  const { data, error } = await supabase.auth.verifyOtp({
    email: newEmail,
    token,
    type: 'email_change',
  })
  if (error) throw error
  return data
}

export async function resendEmailChangeCode(newEmail: string) {
  const { error } = await supabase.auth.resend({
    type: 'email_change',
    email: newEmail,
  })
  if (error) throw error
}
