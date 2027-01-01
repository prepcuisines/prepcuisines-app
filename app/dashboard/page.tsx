'use client'

import { firstOrderPercent } from '@/lib/first-order-offer'
import { useEffect, useState } from 'react'
import { createClient } from '@/utils/supabase/client'
import Header from '../Header'
import RewardsBar from './RewardsBar'
import { startsAfter } from '@/lib/first-delivery'
import { getRewardCredit, type RewardCredit } from '@/lib/milestone-rewards'

function useCountdown(target: string) {
  const [now, setNow] = useState<number | null>(null)
  useEffect(() => {
    setNow(Date.now())
    const interval = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(interval)
  }, [])
  if (now === null) return null
  // See app/menu/OrderingFlow.tsx useCountdown for why this normalisation
  // is needed — naive "YYYY-MM-DD HH:MM:SS" from Postgres is UTC, but
  // new Date() on that shape parses as local time without it.
  const utcTarget = target.includes('Z') || target.includes('+') ? target : `${target.replace(' ', 'T')}Z`
  const diff = new Date(utcTarget).getTime() - now
  if (diff <= 0) return null
  const days = Math.floor(diff / (1000 * 60 * 60 * 24))
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24)
  const minutes = Math.floor((diff / (1000 * 60)) % 60)
  const seconds = Math.floor((diff / 1000) % 60)
  return { days, hours, minutes, seconds }
}

function NextDeliveryLine({
  day,
  formattedDate,
  cutoff,
  meals,
  orderId,
}: {
  day: string
  formattedDate: string
  cutoff: string
  meals?: number | null
  orderId?: string | null
}) {
  const countdown = useCountdown(cutoff)
  const urgent = countdown && countdown.days === 0 && countdown.hours < 6
  return (
    <div className={`pc-dashboard-delivery-line${urgent ? ' urgent' : ''}`}>
      <span className="pc-dashboard-delivery-date">
        {formattedDate}
        {meals ? ` — ${meals} meals` : ''}
      </span>
      {countdown && (
        <span className="pc-dashboard-delivery-countdown">
          cutoff in {countdown.days > 0 ? `${countdown.days}d ` : ''}
          {countdown.hours}h {countdown.minutes}m
        </span>
      )}
      {orderId && (
        <a className="pc-dashboard-edit-order" href={`/edit-order?id=${orderId}`}>
          Edit this order →
        </a>
      )}
    </div>
  )
}

type Profile = {
  full_name: string
  email: string
  subscription_status: string
  subscription_cancelled_at?: string | null
  orders_completed: number
  standing_plan_size: number | null
  second_plan_size: number | null
  standing_delivery_day: string | null
  second_delivery_day: string | null
  deliveries_per_week: number | null
  skip_next_order: boolean
  standing_breakfast_qty: Record<string, number> | null
  standing_dessert_qty: Record<string, number> | null
  standing_skip_breakfast: boolean
  standing_skip_dessert: boolean
  stripe_payment_method_id: string | null
  retention_discount_last_claimed_at: string | null
  winback_discount_pending: boolean
  winback_discount_percent?: number | null
  promo_discount_until?: string | null
  bonus_discount_orders_remaining: number
}

export default function DashboardPage() {
  const [checkingAuth, setCheckingAuth] = useState(true)
  const [loggedIn, setLoggedIn] = useState(false)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [rewardCredit, setRewardCredit] = useState<RewardCredit | null>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [forgotPasswordMode, setForgotPasswordMode] = useState(false)
  const [resetSent, setResetSent] = useState(false)
  const [actionLoading, setActionLoading] = useState(false)
  const [nextDeliveries, setNextDeliveries] = useState<{ day: string; formattedDate: string; cutoff: string; meals: number | null; orderId: string | null }[]>([])
  const [breakfastNames, setBreakfastNames] = useState<string[]>([])
  const [dessertNames, setDessertNames] = useState<string[]>([])

  const loadProfile = async () => {
    const supabase = createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      setLoggedIn(false)
      setCheckingAuth(false)
      return
    }

    setLoggedIn(true)
    const { data } = await supabase
      .from('customer_profiles')
      .select(
        'full_name, email, subscription_status, subscription_cancelled_at, orders_completed, standing_plan_size, second_plan_size, standing_delivery_day, second_delivery_day, deliveries_per_week, skip_next_order, standing_breakfast_qty, standing_dessert_qty, standing_skip_breakfast, standing_skip_dessert, stripe_payment_method_id, retention_discount_last_claimed_at, winback_discount_pending, winback_discount_percent, promo_discount_until, bonus_discount_orders_remaining'
      )
      .eq('id', user.id)
      .single()

    setProfile(data)
    setRewardCredit(await getRewardCredit(supabase, user.id))

    if (data?.standing_delivery_day) {
      const rawDays =
        data.deliveries_per_week === 2 && data.second_delivery_day
          ? [data.standing_delivery_day, data.second_delivery_day]
          : [data.standing_delivery_day]
      // A 2-delivery account should have two different days — if a data
      // issue ever leaves them the same, only show it once rather than
      // duplicating the same delivery on the dashboard.
      const daysToCheck = Array.from(new Set(rawDays))

      const results: {
        day: string
        formattedDate: string
        cutoff: string
        meals: number | null
        orderId: string | null
      }[] = []
      for (const day of daysToCheck) {
        const { data: window } = await supabase
          .from('menu_windows')
          .select('id, week_start_date, cutoff_datetime')
          .eq('delivery_day', day)
          .gt('cutoff_datetime', new Date().toISOString())
          .order('cutoff_datetime', { ascending: true })
          .limit(1)
          .single()

        if (window?.week_start_date && window?.cutoff_datetime) {
          const formatted = new Date(window.week_start_date).toLocaleDateString('en-GB', {
            day: 'numeric',
            month: 'long',
          })
          // Per-day plan size: the second day uses its own size when set.
          const isSecond =
            data.deliveries_per_week === 2 &&
            day === data.second_delivery_day &&
            day !== data.standing_delivery_day
          const meals = isSecond
            ? data.second_plan_size || data.standing_plan_size || null
            : data.standing_plan_size || null
          // If they've already placed an order for this window, link straight
          // to editing it (the edit page enforces the cutoff server-side).
          const { data: existingOrder } = await supabase
            .from('customer_window_orders')
            .select('id, cancelled')
            .eq('customer_id', user.id)
            .eq('menu_window_id', window.id)
            .maybeSingle()
          results.push({
            day,
            formattedDate: `${formatted} (${day})`,
            cutoff: window.cutoff_datetime,
            meals,
            orderId: existingOrder && !existingOrder.cancelled ? existingOrder.id : null,
          })
        }
      }

      // Always show whichever cutoff is expiring soonest first, regardless
      // of which day happens to be their "primary" standing day.
      results.sort((a, b) => new Date(a.cutoff).getTime() - new Date(b.cutoff).getTime())

      setNextDeliveries(results)
    }

    // Resolve standing breakfast/dessert item ids into names for display
    const breakfastIds = data?.standing_skip_breakfast
      ? []
      : Object.keys(data?.standing_breakfast_qty || {}).filter(
          (id) => (data?.standing_breakfast_qty?.[id] || 0) > 0
        )
    const dessertIds = data?.standing_skip_dessert
      ? []
      : Object.keys(data?.standing_dessert_qty || {}).filter(
          (id) => (data?.standing_dessert_qty?.[id] || 0) > 0
        )

    if (breakfastIds.length > 0 || dessertIds.length > 0) {
      const { data: items } = await supabase
        .from('menu_items')
        .select('id, name')
        .in('id', [...breakfastIds, ...dessertIds])

      const nameOf = (id: string) => items?.find((i) => i.id === id)?.name || 'Item'

      setBreakfastNames(
        breakfastIds.map((id) => `${nameOf(id)}${(data?.standing_breakfast_qty?.[id] || 0) > 1 ? ` ×${data?.standing_breakfast_qty?.[id]}` : ''}`)
      )
      setDessertNames(
        dessertIds.map((id) => `${nameOf(id)}${(data?.standing_dessert_qty?.[id] || 0) > 1 ? ` ×${data?.standing_dessert_qty?.[id]}` : ''}`)
      )
    }

    setCheckingAuth(false)
  }

  useEffect(() => {
    loadProfile()
  }, [])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    const supabase = createClient()
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password })
    if (signInError) {
      setError("We couldn't log you in with that email and password. If you haven't signed up yet, place an order to get started.")
      return
    }
    setCheckingAuth(true)
    await loadProfile()
  }

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    try {
      await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })
    } catch {
      setError('Something went wrong. Please try again.')
      return
    }
    setResetSent(true)
  }

  const handleLogout = async () => {
    const supabase = createClient()
    await supabase.auth.signOut()
    setLoggedIn(false)
    setProfile(null)
  }

  const toggleSkip = async () => {
    if (!profile) return
    setActionLoading(true)
    const supabase = createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return

    const newValue = !profile.skip_next_order
    const { error: updateError } = await supabase
      .from('customer_profiles')
      .update({ skip_next_order: newValue })
      .eq('id', user.id)

    if (!updateError) {
      setProfile({ ...profile, skip_next_order: newValue })
    }
    setActionLoading(false)
  }

  const [confirmReactivate, setConfirmReactivate] = useState(false)
  const [secondDayModal, setSecondDayModal] = useState<
    { mode: 'add'; day: string; startDate: string } | { mode: 'stop'; day: string } | null
  >(null)
  const [secondDayError, setSecondDayError] = useState<string | null>(null)

  const hasSecondDay = profile?.deliveries_per_week === 2 && !!profile?.second_delivery_day
  const otherDay = profile?.standing_delivery_day === 'Sunday' ? 'Wednesday' : 'Sunday'

  const openSecondDay = async () => {
    if (!profile) return
    setSecondDayError(null)
    if (hasSecondDay) {
      setSecondDayModal({ mode: 'stop', day: profile.second_delivery_day! })
      return
    }
    setActionLoading(true)
    const supabase = createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    const { data: windows } = await supabase
      .from('menu_windows')
      .select('week_start_date')
      .eq('delivery_day', otherDay)
      .eq('available', true)
      .gt('cutoff_datetime', new Date().toISOString())
      .order('cutoff_datetime', { ascending: true })
      .limit(4)
    // Same rule as auto-fill: never before the first delivery they chose.
    let start: string | null = null
    for (const w of windows || []) {
      if (user && !(await startsAfter(supabase, user.id, w.week_start_date, profile.subscription_cancelled_at))) {
        start = w.week_start_date
        break
      }
    }
    setActionLoading(false)
    if (!start) {
      setSecondDayError(`We can't add a ${otherDay} delivery just now. Please try again soon.`)
      return
    }
    setSecondDayModal({
      mode: 'add',
      day: otherDay,
      startDate: new Date(start).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }),
    })
  }

  const saveSecondDay = async () => {
    if (!profile || !secondDayModal) return
    setActionLoading(true)
    setSecondDayError(null)
    const supabase = createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    const adding = secondDayModal.mode === 'add'
    const { error: updateError } = user
      ? await supabase
          .from('customer_profiles')
          .update({ deliveries_per_week: adding ? 2 : 1, second_delivery_day: adding ? secondDayModal.day : null })
          .eq('id', user.id)
      : { error: true }
    if (updateError) {
      setSecondDayError('That didn\'t save. Please try again.')
    } else {
      setSecondDayModal(null)
      await loadProfile()
    }
    setActionLoading(false)
  }

  const [cancelStep, setCancelStep] = useState<'closed' | 'reason' | 'pause' | 'discount'>('closed')
  const [cancelReason, setCancelReason] = useState('')
  const [reasonGroup, setReasonGroup] = useState('')
  const [cancelNote, setCancelNote] = useState('')
  // Group first, then a specific reason. Saved as "Group: reason" so the
  // admin can count by group or by exact reason.
  const CANCEL_REASONS: Record<string, string[]> = {
    Price: [
      'The price went up when my discount ended',
      'Delivery costs too much',
      'Too expensive for what I get',
      'I only wanted the first-box offer',
      'I found something cheaper',
    ],
    Food: [
      'I got bored and want more variety',
      "The dishes I love weren't on the menu",
      'Portions were too small',
      "I didn't like how some dishes tasted",
      "The macros don't fit my goals",
    ],
    Delivery: [
      'My parcel arrived late',
      'It arrived damaged or warm',
      'Something was missing or wrong',
      "The delivery days don't suit me",
      'I keep missing the delivery',
    ],
    Life: [
      "I'm away or on holiday",
      "I'm taking a break from meal prep or my diet",
      "I've moved or you don't deliver to me",
      'I changed my goals',
      "I'd rather cook for myself",
    ],
    'Using the site': [
      "I got an auto-filled box I didn't want",
      'Changing or cancelling is hard',
      'The 4-meal minimum is too much',
      'My card or payment keeps failing',
    ],
  }

  const openCancelFlow = () => {
    setCancelReason('')
    setReasonGroup('')
    setCancelNote('')
    setCancelStep('reason')
  }

  const acceptPauseOffer = async () => {
    if (!profile) return
    setActionLoading(true)
    const supabase = createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
      setActionLoading(false)
      return
    }
    const { error: updateError } = await supabase
      .from('customer_profiles')
      .update({ skip_next_order: true })
      .eq('id', user.id)
    if (!updateError) {
      setProfile({ ...profile, skip_next_order: true })
      setCancelStep('closed')
    }
    setActionLoading(false)
  }

  const discountEligible = (() => {
    if (!profile?.retention_discount_last_claimed_at) return true
    const sixMonthsAgo = new Date()
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6)
    return new Date(profile.retention_discount_last_claimed_at) < sixMonthsAgo
  })()

  // Two different retention offers depending on where they are in their
  // discount lifecycle: still within the first 5 orders (already getting
  // 20% off) gets the bigger one-off 40% bump; someone who's used all 5 and
  // is back to paying full price gets 4 more discounted orders instead.
  const hasUsedAllInitialDiscountOrders = (profile?.orders_completed || 0) > 5

  const acceptDiscountOffer = async () => {
    if (!profile) return
    setActionLoading(true)
    const supabase = createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
      setActionLoading(false)
      return
    }
    const now = new Date().toISOString()
    const { error: updateError } = await supabase
      .from('customer_profiles')
      .update({ winback_discount_pending: true, retention_discount_last_claimed_at: now })
      .eq('id', user.id)
    if (!updateError) {
      setProfile({ ...profile, winback_discount_pending: true, retention_discount_last_claimed_at: now })
      setCancelStep('closed')
    }
    setActionLoading(false)
  }

  const acceptBonusDiscountOffer = async () => {
    if (!profile) return
    setActionLoading(true)
    const supabase = createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
      setActionLoading(false)
      return
    }
    const now = new Date().toISOString()
    const { error: updateError } = await supabase
      .from('customer_profiles')
      .update({ bonus_discount_orders_remaining: 5, retention_discount_last_claimed_at: now })
      .eq('id', user.id)
    if (!updateError) {
      setProfile({ ...profile, bonus_discount_orders_remaining: 5, retention_discount_last_claimed_at: now })
      setCancelStep('closed')
    }
    setActionLoading(false)
  }

  const cancelSubscription = async () => {
    if (!profile) return
    setActionLoading(true)
    const supabase = createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return

    const res = await fetch('/api/cancel-subscription', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: user.id,
        reason: cancelReason
          ? `${cancelReason}${cancelNote.trim() ? ` \u2014 ${cancelNote.trim().slice(0, 300)}` : ''}`
          : undefined,
      }),
    })

    if (res.ok) {
      setProfile({ ...profile, subscription_status: 'cancelled' })
      setCancelStep('closed')
    }
    setActionLoading(false)
  }

  const reactivateSubscription = async () => {
    if (!profile) return
    setActionLoading(true)
    const supabase = createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return

    const { error: updateError } = await supabase
      .from('customer_profiles')
      .update({ subscription_status: 'active', subscription_cancelled_at: null })
      .eq('id', user.id)

    if (!updateError) {
      setProfile({ ...profile, subscription_status: 'active' })
      setConfirmReactivate(false)
    }
    setActionLoading(false)
  }

  if (checkingAuth) {
    return (
      <>
        <Header />
        <div className="pc-account">
          <div className="pc-account-wrapper">
            <p className="pc-mp-subtitle">Loading…</p>
          </div>
        </div>
      </>
    )
  }

  if (!loggedIn) {
    return (
      <>
        <Header />
        <div className="pc-account">
          <div className="pc-account-wrapper">
            <div className="pc-account-header">
              <div className="pc-mp-eyebrow">Your Account</div>
              <h1 className="pc-mp-title">
                Manage Your <em>Subscription</em>
              </h1>
              <p className="pc-mp-subtitle">Log in to view your plan.</p>
            </div>
            {forgotPasswordMode ? (
              resetSent ? (
                <p className="pc-mp-subtitle" style={{ textAlign: 'center' }}>
                  If an account exists for that email, a password reset link is on its way.
                  Check your inbox, and your spam or junk folder if you can&apos;t see it.
                </p>
              ) : (
                <form className="pc-account-form" onSubmit={handleForgotPassword}>
                  <label className="pc-account-label">Email</label>
                  <input
                    type="email"
                    className="pc-account-input"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                  {error && <div className="pc-account-error">{error}</div>}
                  <button className="pc-checkout-btn primary" type="submit">
                    Send Reset Link
                  </button>
                  <button
                    className="pc-switch-mode-link"
                    type="button"
                    onClick={() => {
                      setForgotPasswordMode(false)
                      setError(null)
                    }}
                  >
                    Back to Log In
                  </button>
                </form>
              )
            ) : (
              <form className="pc-account-form" onSubmit={handleLogin}>
                <label className="pc-account-label">Email</label>
                <input
                  type="email"
                  className="pc-account-input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
                <label className="pc-account-label">Password</label>
                <input
                  type="password"
                  className="pc-account-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                {error && <div className="pc-account-error">{error}</div>}
                <button className="pc-checkout-btn primary" type="submit">
                  Log In
                </button>
                <button
                  className="pc-switch-mode-link"
                  type="button"
                  onClick={() => {
                    setForgotPasswordMode(true)
                    setError(null)
                  }}
                >
                  Forgot your password?
                </button>
              </form>
            )}
          </div>
        </div>
      </>
    )
  }

  if (!profile) {
    return (
      <>
        <Header />
        <div className="pc-account">
          <div className="pc-account-wrapper">
            <div className="pc-account-header">
              <div className="pc-mp-eyebrow">Your Account</div>
              <h1 className="pc-mp-title">
                No <em>Subscription</em> Found
              </h1>
              <p className="pc-mp-subtitle">
                We logged you in, but there's no subscription linked to this account yet.
                If you haven't placed an order before, get started below.
              </p>
            </div>
            <a
              href="/menu"
              className="pc-checkout-btn primary"
              style={{ textDecoration: 'none', textAlign: 'center', display: 'block', maxWidth: 300, margin: '24px auto 0' }}
            >
              Start an Order
            </a>
            <a
              href="mailto:info@prepcuisines.co.uk"
              className="pc-switch-mode-link"
              style={{ textDecoration: 'none', display: 'block', textAlign: 'center' }}
            >
              Contact Support
            </a>
            <button className="pc-switch-mode-link" onClick={handleLogout} type="button">
              Log Out
            </button>
          </div>
        </div>
      </>
    )
  }

  const discountedOrdersRemaining = Math.max(0, 6 - profile.orders_completed)
  const discountLabel =
    profile.orders_completed === 0
      ? `First order — ${firstOrderPercent()}% off`
      : profile.orders_completed <= 5
      ? `Order ${profile.orders_completed + 1} — 20% off (${discountedOrdersRemaining} left at this rate)`
      : 'Full price'

  return (
    <>
      <Header />
      <div className="pc-account">
        <div className="pc-account-wrapper">
          <div className="pc-account-header">
            <div className="pc-mp-eyebrow">Your Account</div>
            <h1 className="pc-mp-title">
              Hi <em>{profile.full_name.split(' ')[0]}</em>
            </h1>
            <p className="pc-mp-subtitle">Here's your subscription at a glance.</p>
          </div>

          {profile.winback_discount_pending && (
            <div className="pc-discount-banner">
              You have <strong>{profile.winback_discount_percent || 40}% off</strong> your next order — it'll be applied automatically, whether
              you order yourself or it's auto-filled.
            </div>
          )}

          {profile.promo_discount_until && new Date(profile.promo_discount_until) > new Date() && (
            <div className="pc-discount-banner">
              You have <strong>20% off every order until 31 December</strong> — applied automatically.
            </div>
          )}

          {profile.bonus_discount_orders_remaining > 0 && (
            <div className="pc-discount-banner">
              You have <strong>{profile.bonus_discount_orders_remaining} order{profile.bonus_discount_orders_remaining === 1 ? '' : 's'} at 20% off</strong> remaining
              — applied automatically to your next {profile.bonus_discount_orders_remaining === 1 ? 'order' : `${profile.bonus_discount_orders_remaining} orders`}.
            </div>
          )}

          {profile.subscription_status === 'active' && (
            <RewardsBar ordersCompleted={profile.orders_completed || 0} credit={rewardCredit} />
          )}

          <div className="pc-dashboard-card">
            <div className="pc-dashboard-row">
              <span>Status</span>
              <span className={`pc-dashboard-status ${profile.subscription_status}`}>
                {profile.subscription_status === 'cancelled'
                  ? 'Cancelled'
                  : profile.skip_next_order
                  ? 'Active — next order skipped'
                  : 'Active'}
              </span>
            </div>
            <div className="pc-dashboard-row">
              <span>Plan</span>
              <span>
                {profile.deliveries_per_week === 2 && profile.second_delivery_day
                  ? `${profile.standing_delivery_day} ×${profile.standing_plan_size || '—'} · ${profile.second_delivery_day} ×${profile.second_plan_size || profile.standing_plan_size || '—'}`
                  : profile.standing_plan_size
                    ? `${profile.standing_plan_size} meals`
                    : 'Not set'}
              </span>
            </div>
            <div className="pc-dashboard-row">
              <span>Breakfast</span>
              <span>
                {profile.standing_skip_breakfast
                  ? 'Skipped'
                  : breakfastNames.length > 0
                  ? breakfastNames.join(', ')
                  : 'Not set'}
              </span>
            </div>
            <div className="pc-dashboard-row">
              <span>Dessert</span>
              <span>
                {profile.standing_skip_dessert
                  ? 'Skipped'
                  : dessertNames.length > 0
                  ? dessertNames.join(', ')
                  : 'Not set'}
              </span>
            </div>
            <div className="pc-dashboard-row">
              <span>Delivery day{profile.deliveries_per_week === 2 ? 's' : ''}</span>
              <span>
                {profile.deliveries_per_week === 2 &&
                profile.second_delivery_day &&
                profile.second_delivery_day !== profile.standing_delivery_day
                  ? `${profile.standing_delivery_day} & ${profile.second_delivery_day}`
                  : profile.standing_delivery_day || 'Not set'}
              </span>
            </div>
            <div className="pc-dashboard-row pc-dashboard-row-deliveries">
              <span>Next {nextDeliveries.length > 1 ? 'deliveries' : 'delivery'}</span>
            
              <div className="pc-dashboard-delivery-lines">
                {nextDeliveries.length > 0 ? (
                  nextDeliveries.map((d, i) => (
                    <NextDeliveryLine
                      key={`${d.day}-${d.formattedDate}-${i}`}
                      day={d.day}
                      formattedDate={d.formattedDate}
                      cutoff={d.cutoff}
                      meals={d.meals}
                      orderId={d.orderId}
                    />
                  ))
                ) : (
                  <span>Not set</span>
                )}
              </div>
            </div>
            <div className="pc-dashboard-row">
              <span>Pricing</span>
              <span>{discountLabel}</span>
            </div>
          </div>

          {profile.subscription_status === 'cancelled' && (
            <div className="pc-dashboard-actions">
              <a href="/order-history" className="pc-checkout-btn primary" style={{ textDecoration: 'none', textAlign: 'center' }}>
                Order History
              </a>
              <p className="pc-mp-subtitle" style={{ textAlign: 'center', fontSize: 15, margin: '0 0 16px' }}>
                Need help with an order? You don&apos;t need to reactivate.
              </p>
              {profile.stripe_payment_method_id ? (
                <button
                  className="pc-checkout-btn secondary"
                  onClick={() => setConfirmReactivate(true)}
                  disabled={actionLoading}
                >
                  {actionLoading ? 'Reactivating…' : 'Reactivate My Subscription'}
                </button>
              ) : (
                <>
                  <p className="pc-mp-subtitle" style={{ textAlign: 'center', marginBottom: 16 }}>
                    We'll need a payment method on file before reactivating.
                  </p>
                  <a
                    href="/update-payment-method"
                    className="pc-checkout-btn secondary"
                    style={{ textDecoration: 'none', textAlign: 'center' }}
                  >
                    Add a Payment Method
                  </a>
                </>
              )}
              <p className="pc-mp-subtitle" style={{ textAlign: 'center', fontSize: 13, marginTop: 8 }}>
                Your plan, delivery day, and favourites are all still saved — reactivating
                picks up right where you left off.
              </p>
            </div>
          )}

          {profile.subscription_status !== 'cancelled' && (
            <div className="pc-dashboard-actions">
              <a href="/menu" className="pc-checkout-btn primary" style={{ textDecoration: 'none', textAlign: 'center' }}>
                Order This Week's Meals
              </a>
              <a href="/change-delivery-day" className="pc-checkout-btn secondary" style={{ textDecoration: 'none', textAlign: 'center' }}>
                Change Delivery Day
              </a>
              <button className="pc-checkout-btn secondary" onClick={openSecondDay} disabled={actionLoading}>
                {hasSecondDay ? `Stop My ${profile.second_delivery_day} Delivery` : `Add a ${otherDay} Delivery`}
              </button>
              {secondDayError && !secondDayModal && <div className="pc-account-error">{secondDayError}</div>}
              <a href="/change-plan" className="pc-checkout-btn secondary" style={{ textDecoration: 'none', textAlign: 'center' }}>
                Change Plan
              </a>
              <a href="/update-address" className="pc-checkout-btn secondary" style={{ textDecoration: 'none', textAlign: 'center' }}>
                Update Address &amp; Details
              </a>
              <a href="/favourites" className="pc-checkout-btn secondary" style={{ textDecoration: 'none', textAlign: 'center' }}>
                Choose Your Favourites
              </a>
              <a href="/order-history" className="pc-checkout-btn secondary" style={{ textDecoration: 'none', textAlign: 'center' }}>
                Order History
              </a>
              <a href="/update-payment-method" className="pc-checkout-btn secondary" style={{ textDecoration: 'none', textAlign: 'center' }}>
                Update Payment Method
              </a>
              <a href="/change-password" className="pc-checkout-btn secondary" style={{ textDecoration: 'none', textAlign: 'center' }}>
                Change Password
              </a>
              <button
                className="pc-checkout-btn secondary"
                onClick={toggleSkip}
                disabled={actionLoading}
              >
                {profile.skip_next_order ? 'Undo Skip' : 'Skip Next Order'}
              </button>
              <button
                className="pc-switch-mode-link pc-dashboard-cancel"
                onClick={openCancelFlow}
                disabled={actionLoading}
              >
                Cancel Subscription
              </button>
            </div>
          )}

          <a
            href="mailto:info@prepcuisines.co.uk"
            className="pc-switch-mode-link"
            style={{ textDecoration: 'none', display: 'block', textAlign: 'center' }}
          >
            Contact Support
          </a>
          <button className="pc-switch-mode-link" onClick={handleLogout} type="button">
            Log Out
          </button>
        </div>
      </div>

      {secondDayModal && (
        <div className="pc-cancel-modal-overlay">
          <div className="pc-cancel-modal" role="dialog" aria-modal="true" aria-labelledby="pc-second-day-title">
            <h3 id="pc-second-day-title">
              {secondDayModal.mode === 'add'
                ? `Add a ${secondDayModal.day} delivery?`
                : `Stop your ${secondDayModal.day} delivery?`}
            </h3>
            {secondDayModal.mode === 'add' ? (
              <p>
                <strong>It starts on {secondDayModal.day} {secondDayModal.startDate}.</strong> You&apos;ll then get two
                boxes every week, {profile.standing_delivery_day} and {secondDayModal.day}. Each one is charged
                separately, with its own delivery fee.
              </p>
            ) : (
              <p>
                You&apos;ll go back to one box a week, on {profile.standing_delivery_day}. Any {secondDayModal.day} order
                that&apos;s already been placed will still arrive.
              </p>
            )}
            {secondDayError && <div className="pc-account-error">{secondDayError}</div>}
            <div className="pc-dashboard-actions">
              <button className="pc-checkout-btn primary" onClick={saveSecondDay} disabled={actionLoading}>
                {actionLoading
                  ? 'Saving…'
                  : secondDayModal.mode === 'add'
                    ? `Yes, add ${secondDayModal.day}`
                    : `Yes, stop ${secondDayModal.day}`}
              </button>
              <button className="pc-checkout-btn secondary" onClick={() => setSecondDayModal(null)} disabled={actionLoading}>
                {secondDayModal.mode === 'add' ? 'No, keep one delivery' : 'No, keep both'}
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmReactivate && (
        <div className="pc-cancel-modal-overlay">
          <div className="pc-cancel-modal" role="dialog" aria-modal="true" aria-labelledby="pc-reactivate-title">
            <h3 id="pc-reactivate-title">Restart your subscription?</h3>
            <p>
              We&apos;ll send you a box every week and charge your saved card each time, unless you skip or cancel
              before the cutoff.
            </p>
            <div className="pc-dashboard-actions">
              <button className="pc-checkout-btn primary" onClick={reactivateSubscription} disabled={actionLoading}>
                {actionLoading ? 'Restarting…' : 'Yes, restart it'}
              </button>
              <button className="pc-checkout-btn secondary" onClick={() => setConfirmReactivate(false)} disabled={actionLoading}>
                No, keep it cancelled
              </button>
            </div>
          </div>
        </div>
      )}

      {cancelStep !== 'closed' && (
        <div className="pc-cancel-modal-overlay" onClick={() => setCancelStep('closed')}>
          <div className="pc-cancel-modal" onClick={(e) => e.stopPropagation()}>
            {cancelStep === 'reason' && (
              <>
                <h3>Sorry to see you thinking of leaving</h3>
                <p>
                  {reasonGroup
                    ? 'Which one fits best? It helps us do better.'
                    : 'Mind telling us why? It helps us do better.'}
                </p>
                {!reasonGroup ? (
                  <div className="pc-cancel-reason-list">
                    {Object.keys(CANCEL_REASONS).map((g) => (
                      <button key={g} className="pc-cancel-reason-btn" onClick={() => setReasonGroup(g)}>
                        {g}
                      </button>
                    ))}
                    <button
                      className={`pc-cancel-reason-btn ${cancelReason === 'Other' ? 'pc-cancel-reason-btn-active' : ''}`}
                      onClick={() => setCancelReason('Other')}
                    >
                      Something else
                    </button>
                  </div>
                ) : (
                  <div className="pc-cancel-reason-list">
                    {CANCEL_REASONS[reasonGroup].map((r) => {
                      const value = `${reasonGroup}: ${r}`
                      return (
                        <button
                          key={r}
                          className={`pc-cancel-reason-btn ${cancelReason === value ? 'pc-cancel-reason-btn-active' : ''}`}
                          onClick={() => setCancelReason(value)}
                        >
                          {r}
                        </button>
                      )
                    })}
                    <button
                      className="pc-switch-mode-link"
                      onClick={() => {
                        setReasonGroup('')
                        setCancelReason('')
                      }}
                      type="button"
                    >
                      ← Back
                    </button>
                  </div>
                )}
                <textarea
                  className="pc-account-input"
                  rows={2}
                  maxLength={300}
                  placeholder="Anything else we should know? (optional)"
                  value={cancelNote}
                  onChange={(e) => setCancelNote(e.target.value)}
                  style={{ width: '100%', marginBottom: 16, resize: 'vertical' }}
                />
                <button
                  className="pc-checkout-btn primary"
                  disabled={!cancelReason}
                  onClick={() => setCancelStep('pause')}
                >
                  Continue
                </button>
                <button
                  className="pc-switch-mode-link"
                  onClick={() => setCancelStep('closed')}
                  style={{ marginTop: 12 }}
                >
                  Never mind, stay
                </button>
              </>
            )}

            {cancelStep === 'pause' && (
              <>
                <h3>Just need a break?</h3>
                <p>Skip your next order instead — your account and preferences stay exactly as they are, and you can come back whenever you're ready.</p>
                <button className="pc-checkout-btn primary" onClick={acceptPauseOffer} disabled={actionLoading}>
                  Skip my next order
                </button>
                <button
                  className="pc-switch-mode-link"
                  onClick={() => setCancelStep('discount')}
                  style={{ marginTop: 12 }}
                >
                  No thanks, continue to cancel
                </button>
              </>
            )}

            {cancelStep === 'discount' && (
              <>
                {discountEligible ? (
                  hasUsedAllInitialDiscountOrders ? (
                    <>
                      <h3>Before you go — one more thing</h3>
                      <p>Stay subscribed and we'll give you 5 more orders at 20% off.</p>
                      <button
                        className="pc-checkout-btn primary"
                        onClick={acceptBonusDiscountOffer}
                        disabled={actionLoading}
                      >
                        Get 5 orders at 20% off
                      </button>
                    </>
                  ) : (
                    <>
                      <h3>Before you go — one more thing</h3>
                      <p>Stay subscribed and get 40% off your next order.</p>
                      <button className="pc-checkout-btn primary" onClick={acceptDiscountOffer} disabled={actionLoading}>
                        Get 40% off my next order
                      </button>
                    </>
                  )
                ) : (
                  <>
                    <h3>Before you go</h3>
                    <p>
                      You've already used this discount recently — it'll be available again from{' '}
                      {(() => {
                        const nextEligible = new Date(profile.retention_discount_last_claimed_at!)
                        nextEligible.setMonth(nextEligible.getMonth() + 6)
                        return nextEligible.toLocaleDateString('en-GB', {
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric',
                        })
                      })()}
                      .
                    </p>
                  </>
                )}
                <button
                  className="pc-switch-mode-link pc-dashboard-cancel"
                  onClick={cancelSubscription}
                  disabled={actionLoading}
                  style={{ marginTop: 12 }}
                >
                  {discountEligible ? 'No thanks, cancel my subscription' : 'Cancel my subscription'}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  )
}
