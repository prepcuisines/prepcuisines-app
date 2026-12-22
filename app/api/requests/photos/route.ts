import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { randomUUID } from 'crypto'
import { createClient as createServerClient } from '@/utils/supabase/server'
import { createClient as createServiceClient } from '@supabase/supabase-js'
import { REQUEST_PHOTO_BUCKET, WAITING } from '@/lib/order-requests'

export const dynamic = 'force-dynamic'

const supabase = createServiceClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

const MAX_PHOTOS = 5
const MAX_BYTES = 6 * 1024 * 1024
const TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
}

const failed = (message: string, status = 400) => NextResponse.json({ error: message }, { status })

// One photo per call, attached to the customer's own open request.
export async function POST(req: NextRequest) {
  const cookieStore = await cookies()
  const {
    data: { user },
  } = await createServerClient(cookieStore).auth.getUser()
  if (!user) return failed('Please sign in', 401)

  const form = await req.formData().catch(() => null)
  const requestId = String(form?.get('requestId') || '')
  const file = form?.get('file')
  if (!requestId || !(file instanceof File)) return failed('Bad request')

  const ext = TYPES[file.type]
  if (!ext) return failed('Please choose a JPG, PNG, WebP or HEIC photo.')
  if (file.size > MAX_BYTES) return failed('That photo is too large. Photos can be up to 6 MB.')

  const { data: request } = await supabase
    .from('order_requests')
    .select('id, customer_id, status, photos')
    .eq('id', requestId)
    .maybeSingle()
  if (!request || request.customer_id !== user.id) return failed('Request not found', 404)
  if (!WAITING.includes(request.status)) return failed('This request is closed.')
  if ((request.photos || []).length >= MAX_PHOTOS) return failed(`You can add up to ${MAX_PHOTOS} photos.`)

  const path = `${requestId}/${randomUUID()}.${ext}`
  const { error } = await supabase.storage
    .from(REQUEST_PHOTO_BUCKET)
    .upload(path, Buffer.from(await file.arrayBuffer()), { contentType: file.type, upsert: false })
  if (error) return failed('The photo did not upload. Please try again.', 500)

  const { error: saveError } = await supabase
    .from('order_requests')
    .update({ photos: [...(request.photos || []), path], updated_at: new Date().toISOString() })
    .eq('id', requestId)
  if (saveError) return failed('The photo did not save. Please try again.', 500)

  return NextResponse.json({ ok: true })
}
