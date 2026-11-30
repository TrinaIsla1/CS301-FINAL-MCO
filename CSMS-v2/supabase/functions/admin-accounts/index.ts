// Edge Function: admin-accounts
// Admin-only. Creates login accounts for students / instructors with a FIXED default initial password
// (same for everyone), or resets an existing account back to that default password. The person signs in with the email on
// their record + that password and is forced to choose their own password straight away
// (profiles.must_change_password, see migration 0007). No email verification is involved: email
// ownership is only verified later, when they change their email from their profile.
//
// Deploy:  supabase functions deploy admin-accounts --no-verify-jwt
// (the function checks the caller's token itself and requires an active admin;
//  SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided automatically.)
//
// Request:  { action: 'provision', kind: 'student'|'instructor', ids: string[] }   (max 50 ids)
//           { action: 'reset',     kind: 'student'|'instructor', id: string }
// Response: { accounts: [{ id, identifier, full_name, email, password }], skipped: [{ identifier, reason }] }
import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const reply = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  })

const KINDS = {
  student: { table: 'student_records', idCol: 'student_number' },
  instructor: { table: 'instructors', idCol: 'instructor_code' },
} as const
type Kind = keyof typeof KINDS

const MAX_IDS = 50

// Fixed initial password shared by every newly created / reset account.
// Override without touching code:  supabase secrets set DEFAULT_INITIAL_PASSWORD="YourPassword"
// Must be at least 8 characters (the app enforces 8 on password change).
const DEFAULT_PASSWORD =
  Deno.env.get('DEFAULT_INITIAL_PASSWORD') || 'Csms@12345'

// Every account still has must_change_password = true, so this default only works for the first sign-in.
function generatePassword(): string {
  return DEFAULT_PASSWORD
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS')
    return new Response(null, { status: 204, headers: cors })
  if (req.method !== 'POST') return reply(405, { error: 'Method not allowed' })

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  )

  // ---- caller must be a signed-in, active admin ----
  const token = (req.headers.get('Authorization') ?? '').replace(
    /^Bearer\s+/i,
    '',
  )
  const { data: caller, error: callerErr } = await admin.auth.getUser(token)
  if (callerErr || !caller?.user)
    return reply(401, { error: 'Please sign in again.' })
  const { data: prof } = await admin
    .from('profiles')
    .select('role, is_active')
    .eq('id', caller.user.id)
    .maybeSingle()
  if (!prof || prof.role !== 'admin' || !prof.is_active)
    return reply(403, { error: 'Only administrators can do that.' })

  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return reply(400, { error: 'Invalid request' })
  }
  const kind = String(body.kind ?? '') as Kind
  if (!(kind in KINDS)) return reply(400, { error: 'Invalid request' })
  const { table, idCol } = KINDS[kind]
  const cols = `id, ${idCol}, full_name, email, auth_user_id, is_active`

  // ---------------- reset: new initial password for an existing account ----------------
  if (body.action === 'reset') {
    const { data: rec } = await admin
      .from(table)
      .select(cols)
      .eq('id', String(body.id ?? ''))
      .maybeSingle()
    // deno-lint-ignore no-explicit-any
    const r = rec as any
    if (!r) return reply(404, { error: 'Record not found.' })
    if (!r.auth_user_id)
      return reply(422, {
        error: 'This person has no account yet. Use "Create accounts" instead.',
      })
    if (!r.is_active)
      return reply(422, { error: 'This record is archived. Restore it first.' })

    const password = generatePassword()
    const { data: upd, error: updErr } = await admin.auth.admin.updateUserById(
      r.auth_user_id,
      { password },
    )
    if (updErr || !upd?.user)
      return reply(422, {
        error: updErr?.message ?? 'Could not reset the password.',
      })
    await admin
      .from('profiles')
      .update({ must_change_password: true })
      .eq('id', r.auth_user_id)

    // upd.user.email is the CURRENT login email (it may differ from the record if they changed it)
    return reply(200, {
      accounts: [
        {
          id: r.id,
          identifier: r[idCol],
          full_name: r.full_name,
          email: upd.user.email,
          password,
        },
      ],
      skipped: [],
    })
  }

  // ---------------- provision: create accounts ----------------
  if (body.action !== 'provision')
    return reply(400, { error: 'Invalid request' })
  const ids = Array.isArray(body.ids) ? body.ids.map(String) : []
  if (ids.length === 0 || ids.length > MAX_IDS)
    return reply(400, {
      error: `Send between 1 and ${MAX_IDS} records at a time.`,
    })

  const accounts: Record<string, unknown>[] = []
  const skipped: { identifier: string; reason: string }[] = []

  for (const id of ids) {
    const { data: rec } = await admin
      .from(table)
      .select(cols)
      .eq('id', id)
      .maybeSingle()
    // deno-lint-ignore no-explicit-any
    const r = rec as any
    if (!r) {
      skipped.push({ identifier: id, reason: 'Record not found.' })
      continue
    }
    const who = String(r[idCol])
    if (!r.is_active) {
      skipped.push({ identifier: who, reason: 'Archived / inactive.' })
      continue
    }
    if (r.auth_user_id) {
      skipped.push({ identifier: who, reason: 'Already has an account.' })
      continue
    }
    const email = String(r.email ?? '')
      .trim()
      .toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      skipped.push({ identifier: who, reason: 'No valid email on the record.' })
      continue
    }

    const password = generatePassword()
    // email_confirm: true -> usable immediately, no verification email.
    const { data: created, error: createErr } =
      await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: r.full_name },
      })
    if (createErr || !created?.user) {
      skipped.push({
        identifier: who,
        reason: /already|registered|exists/i.test(createErr?.message ?? '')
          ? 'That email already belongs to another account.'
          : (createErr?.message ?? 'Could not create the account.'),
      })
      continue
    }
    const userId = created.user.id

    // claim the record (only if still unclaimed)
    const { data: claimed, error: claimErr } = await admin
      .from(table)
      .update({ auth_user_id: userId })
      .eq('id', r.id)
      .is('auth_user_id', null)
      .select('id')
    if (claimErr || !claimed?.length) {
      await admin.auth.admin.deleteUser(userId)
      skipped.push({
        identifier: who,
        reason: 'Could not link the account (try again).',
      })
      continue
    }

    // The new-user trigger always creates a 'student' profile; set name / role / forced password change.
    const { error: profErr } = await admin
      .from('profiles')
      .update({
        full_name: r.full_name,
        must_change_password: true,
        ...(kind === 'instructor' ? { role: 'instructor' } : {}),
      })
      .eq('id', userId)
    if (profErr) {
      await admin.auth.admin.deleteUser(userId) // also releases the claim (auth_user_id is ON DELETE SET NULL)
      skipped.push({
        identifier: who,
        reason: 'Could not finish setting up the account (try again).',
      })
      continue
    }

    accounts.push({
      id: r.id,
      identifier: who,
      full_name: r.full_name,
      email,
      password,
    })
  }

  return reply(200, { accounts, skipped })
})
