// Edge Function: register-student
// Creates a student's login account WITHOUT an email-verification step, but only when the student number
// and email they enter match an unclaimed roster record. Email verification is still required later
// when the student changes their email (Auth "Confirm email" must stay ON, see README).
//
// Deploy:  supabase functions deploy register-student --no-verify-jwt
// (SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided to the function automatically.)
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

// One message for every roster failure so the endpoint can't be used to probe the roster.
const GENERIC =
  "We couldn't verify those details. Check your student number and school email, or contact the registrar."

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS')
    return new Response(null, { status: 204, headers: cors })
  if (req.method !== 'POST') return reply(405, { error: 'Method not allowed' })

  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return reply(400, { error: 'Invalid request' })
  }

  const studentNumber = String(body.student_number ?? '').trim()
  const email = String(body.email ?? '')
    .trim()
    .toLowerCase()
  const password = String(body.password ?? '')

  if (studentNumber.length < 3 || studentNumber.length > 40)
    return reply(422, { error: GENERIC })
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return reply(422, { error: GENERIC })
  if (password.length < 8)
    return reply(422, { error: 'Password must be at least 8 characters.' })

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    {
      auth: { persistSession: false, autoRefreshToken: false },
    },
  )

  const { data: rec, error: recErr } = await admin
    .from('student_records')
    .select('id, full_name, email, auth_user_id, is_active')
    .eq('student_number', studentNumber)
    .maybeSingle()
  if (recErr)
    return reply(500, { error: 'Something went wrong. Please try again.' })

  if (
    !rec ||
    !rec.is_active ||
    rec.auth_user_id ||
    !rec.email ||
    rec.email.trim().toLowerCase() !== email
  ) {
    return reply(422, { error: GENERIC })
  }

  // email_confirm: true  ->  the account is usable immediately, no verification email.
  const { data: created, error: createErr } = await admin.auth.admin.createUser(
    {
      email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: rec.full_name,
        student_number: studentNumber,
      },
    },
  )
  if (createErr || !created?.user) {
    if (createErr?.code === 'weak_password')
      return reply(422, { error: createErr.message })
    return reply(422, { error: GENERIC }) // includes "email already registered"
  }

  // claim the roster record (only if still unclaimed, so two simultaneous sign-ups can't both win)
  const { data: claimed, error: claimErr } = await admin
    .from('student_records')
    .update({ auth_user_id: created.user.id })
    .eq('id', rec.id)
    .is('auth_user_id', null)
    .select('id')
  if (claimErr || !claimed?.length) {
    await admin.auth.admin.deleteUser(created.user.id)
    return reply(422, { error: GENERIC })
  }

  return reply(200, { ok: true })
})
