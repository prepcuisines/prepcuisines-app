import MenuContent from './MenuContent'

// Cutoffs change by the second — never let Next.js cache this page or the
// Supabase queries inside it, or you'll see stale/expired windows.
export const dynamic = 'force-dynamic'
export const revalidate = 0

export default function Page() {
  return <MenuContent />
}
