import { supabase } from "../lib/supabase";
import type { Profile } from "../types/database";

export async function login(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}

export async function logout() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

/** Student self-registration, no email verification. The `register-student` Edge Function checks the student number + email
 *  against the roster, creates an already-confirmed account and links it; then we sign the student straight in.
 *  Academic data is never submitted: it comes from the roster. Email verification only happens when the email is changed later. */
export async function registerStudent(studentNumber: string, email: string, password: string) {
  const { error } = await supabase.functions.invoke("register-student", {
    body: { student_number: studentNumber.trim(), email: email.trim(), password },
  });
  if (error) {
    let message = "Registration failed. Please try again.";
    const res = (error as { context?: Response }).context;
    if (res && typeof res.json === "function") {
      try { const b = await res.json(); if (b?.error) message = String(b.error); } catch { /* keep default */ }
    }
    throw new Error(message);
  }
  await login(email.trim(), password);
}

/** Confirm sign-up with the 6-digit code from the email (needs {{ .Token }} in the Confirm signup template). */
export async function verifySignupCode(email: string, token: string) {
  const { data, error } = await supabase.auth.verifyOtp({ email, token, type: "signup" });
  if (error) throw error;
  return data;
}

export async function resendSignupCode(email: string) {
  const { error } = await supabase.auth.resend({ type: "signup", email });
  if (error) throw error;
}

export async function requestPasswordReset(email: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/reset-password`,
  });
  if (error) throw error;
}

export async function updatePassword(password: string) {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw error;
}

export async function getProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle();
  if (error) throw error;
  return data as Profile | null;
}

export async function linkStudent(studentNumber: string): Promise<boolean> {
  const { error } = await supabase.rpc("link_student_record", { p_student_number: studentNumber });
  return !error;
}

export async function linkInstructor(): Promise<boolean> {
  const { data, error } = await supabase.rpc("link_instructor_account");
  return !error && data === true;
}

export async function hasLinkedStudentRecord(userId: string): Promise<boolean> {
  const { data, error } = await supabase.from("student_records").select("id").eq("auth_user_id", userId).maybeSingle();
  if (error) throw error;   // a network error must not look like "not linked" (load() treats a throw as a retryable load error)
  return !!data;
}

/** Start an email change. Supabase sends a 6-digit code to the NEW address (see README: "Secure email change" must be OFF,
 *  otherwise a second confirmation is also required from the old address). The login email stays the old one until verified. */
export async function requestEmailChange(newEmail: string) {
  const { error } = await supabase.auth.updateUser({ email: newEmail });
  if (error) throw error;
}

export async function verifyEmailChange(newEmail: string, token: string) {
  const { data, error } = await supabase.auth.verifyOtp({ email: newEmail, token, type: "email_change" });
  if (error) throw error;
  return data;
}

export async function resendEmailChangeCode(newEmail: string) {
  const { error } = await supabase.auth.resend({ type: "email_change", email: newEmail });
  if (error) throw error;
}
