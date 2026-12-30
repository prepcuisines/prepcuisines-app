import type { NextRequest } from 'next/server'

// True only if this request came from a browser whose visitor clicked
// "Accept" on the cookie banner. Used to decide whether advertising events
// may be sent to Meta.
export function hasAdConsent(req: NextRequest): boolean {
  return req.cookies.get('pc_ads_consent')?.value === 'granted'
}

// Browser details Meta uses to match a server-side purchase to the ad click:
// IP, browser, and the _fbp / _fbc cookies. Without these Meta can only match
// on the hashed email, which misses most people who sign up with a different
// email to their Facebook / Instagram one.
export function metaRequestContext(req: NextRequest) {
  const fwd = req.headers.get('x-forwarded-for')
  const clientIp = (fwd ? fwd.split(',')[0].trim() : req.headers.get('x-real-ip')) || null
  return {
    clientIp,
    userAgent: req.headers.get('user-agent'),
    fbp: req.cookies.get('_fbp')?.value ?? null,
    fbc: req.cookies.get('_fbc')?.value ?? null,
    sourceUrl: req.headers.get('referer') || undefined,
  }
}
