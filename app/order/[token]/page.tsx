import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import MenuContent from '../../menu/MenuContent'
import { PRIVATE_ORDER_TOKEN } from '@/lib/private-order-link'

export const dynamic = 'force-dynamic'
export const revalidate = 0

export const metadata: Metadata = {
  title: 'Order | prepcuisines',
  robots: { index: false, follow: false },
}

// Private link for friends and family. Same menu, prices and checkout as the
// public site (pay as you go, or subscribe), without the site navigation.
export default async function PrivateOrderPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  if (token !== PRIVATE_ORDER_TOKEN) notFound()
  return <MenuContent hideHeader />
}
