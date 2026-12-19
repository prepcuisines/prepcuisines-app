import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { fetchAllRows } from '@/lib/fetch-all'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

function isAuthorized(req: NextRequest) {
  const session = req.cookies.get('pc_admin_session')?.value
  return !!session && session === process.env.ADMIN_SESSION_SECRET
}

export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: 'Not authorized' }, { status: 401 })
  }

  try {
    const leads = await fetchAllRows((from, to) =>
      supabase
        .from('marketing_leads')
        .select('id, email, full_name, phone, source, created_at')
        .order('created_at', { ascending: false })
        .order('id')
        .range(from, to)
    )
    return NextResponse.json({ leads })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
