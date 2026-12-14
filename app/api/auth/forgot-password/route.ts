import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { sendEmailViaNeo } from '@/lib/send-email'

// Sends our own branded password-reset email instead of Supabase's default
// one (which says "Supabase Auth" and links back to the project Site URL).
// The link points at /reset-password?token_hash=... on our own site, and the
// token is only used when the person taps "Continue" on that page, so email
// scanners that open links in the background can't use it up.
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.prepcuisines.co.uk').replace(/\/$/, '')

export function buildResetEmailHtml(link: string) {
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Reset your password</title></head>
<body style="margin:0;padding:0;background:#f5f0e8;">
<table border="0" cellpadding="0" cellspacing="0" width="100%" style="background:#f5f0e8;"><tr><td align="center" style="padding:20px 10px;">
<table border="0" cellpadding="0" cellspacing="0" width="520" style="max-width:520px;width:100%;">
  <tr><td align="center" style="background:#1a2e1a;border-radius:14px 14px 0 0;padding:28px 20px;">
    <img alt="prepcuisines" src="${SITE}/logo-email.png" width="220" style="display:block;width:220px;max-width:100%;height:auto;border:0;"/>
  </td></tr>
  <tr><td style="background:#ffffff;padding:34px 34px 10px;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.7;color:#333333;">
    <h1 style="margin:0 0 14px;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:28px;line-height:1.2;color:#1a2e1a;">Reset your password</h1>
    <p style="margin:0 0 6px;">We got a request to reset the password on your prepcuisines account. Tap the button to choose a new one.</p>
  </td></tr>
  <tr><td align="center" style="background:#ffffff;padding:18px 34px 26px;">
    <table border="0" cellpadding="0" cellspacing="0"><tr><td align="center" style="background:#1a2e1a;border-radius:40px;">
      <a href="${link}" style="display:inline-block;padding:16px 36px;font-family:Helvetica,Arial,sans-serif;font-size:16px;font-weight:800;color:#f5f0e8;text-decoration:none;">Choose a new password</a>
    </td></tr></table>
  </td></tr>
  <tr><td style="background:#ffffff;border-radius:0 0 14px 14px;padding:0 34px 30px;font-family:Helvetica,Arial,sans-serif;font-size:13px;line-height:1.6;color:#777777;">
    The link works once and expires in an hour. If you didn't ask for this, you can ignore this email and your password stays the same.
  </td></tr>
  <tr><td align="center" style="padding:18px 20px;font-family:Helvetica,Arial,sans-serif;font-size:11px;color:#999999;">prepcuisines</td></tr>
</table>
</td></tr></table>
</body></html>`
}

export async function POST(req: NextRequest) {
  let email = ''
  try {
    const body = await req.json()
    email = String(body?.email || '').trim().toLowerCase()
  } catch {
    // fall through to the generic response below
  }

  // Always answer the same way so this can't be used to find out who has an account.
  const ok = NextResponse.json({ ok: true })
  if (!email || !email.includes('@')) return ok

  try {
    const { data, error } = await supabase.auth.admin.generateLink({ type: 'recovery', email })
    const tokenHash = data?.properties?.hashed_token
    if (error || !tokenHash) return ok
    const link = `${SITE}/reset-password?token_hash=${encodeURIComponent(tokenHash)}`
    const subject = 'Reset your prepcuisines password'
    const html = buildResetEmailHtml(link)
    let sent = false
    if (process.env.RESEND_API_KEY) {
      try {
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            from: process.env.RESEND_FROM_ADDRESS || 'prepcuisines <onboarding@resend.dev>',
            to: email,
            subject,
            html,
          }),
        })
        sent = res.ok
        if (!res.ok) console.error('Reset email: Resend rejected it', res.status, await res.text())
      } catch (err) {
        console.error('Reset email: Resend request failed', err)
      }
    } else {
      console.error('Reset email: RESEND_API_KEY is not set')
    }
    // Resend didn't take it: send from the shop mailbox instead so the customer still gets it.
    if (!sent) await sendEmailViaNeo(email, subject, html)
  } catch (err) {
    console.error('forgot-password failed:', err)
  }
  return ok
}
