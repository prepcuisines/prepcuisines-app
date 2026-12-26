'use client'

import HomeChart from './HomeChart'
import ReminderPopup from './ReminderPopup'
import TodayTasksPopup from './TodayTasksPopup'

import { PROTEIN_GROUPS, proteinGroupFor } from '@/lib/protein-groups'
import { checkMenu, targetFor, ruleApplies, PROTEIN_LABEL, type Protein } from '@/lib/menu-planner'
import { useEffect, useMemo, useRef, useState } from 'react'
import Papa from 'papaparse'
import CookSheetBreakdown from '../../components/admin/CookSheetBreakdown'
import CostsPanel from '../../components/admin/CostsPanel'
import CalendarPanel from '../../components/admin/CalendarPanel'
import RequestsPanel from '../../components/admin/RequestsPanel'
import BillsPanel from '../../components/admin/BillsPanel'
import EmailMarketingPanel from '../../components/admin/EmailMarketingPanel'
import CashLinksPanel from '../../components/admin/CashLinksPanel'
import StokeDeliveryUpdatePanel from '../../components/admin/StokeDeliveryUpdatePanel'
import ExtrasPanel from '../../components/admin/ExtrasPanel'
import CreatorsPanel from '../../components/admin/CreatorsPanel'

type Overview = {
  range?: {
    from: string
    to: string
    sales: number
    orders: number
    meals: number
    avgBasket: number
    newCustomers: number
  }
  totalCustomers: number
  activeSubscriptions: number
  newSignupsThisWeek: number
  revenueThisWeek: number
  ordersThisWeek: number
  averageLtv?: number
  ltvCustomerCount?: number
  todaysOrderCount?: number
  todaysMeals?: number
  todaysAvgBasket?: number
  avgMealsPerOrder?: number
}

type Customer = {
  id: string
  full_name: string | null
  email: string | null
  phone: string | null
  house_number: string | null
  street: string | null
  postcode: string | null
  subscription_status: string | null
  subscription_cancelled_at: string | null
  cancellation_reason: string | null
  effectiveStatus?: string | null
  avgDaysBetweenOrders?: number | null
  orders_completed: number | null
  standing_plan_size: number | null
  second_plan_size: number | null
  standing_delivery_day: string | null
  second_delivery_day: string | null
  deliveries_per_week: number | null
  skip_next_order: boolean | null
  created_at: string
  marketing_consent: boolean | null
  winback_discount_pending?: boolean | null
  bonus_discount_orders_remaining?: number | null
  permanent_discount_percent?: number | null
  winback_last_sent_at?: string | null
  retention_discount_last_claimed_at?: string | null
  lastOrderAt: string | null
  daysSinceLastOrder: number | null
  orderCount: number
  totalSpend: number
  lapsedTier: '30' | '60' | '90+' | null
  isNewThisWeek: boolean
  isLoyal: boolean
  isWinBackCandidate: boolean
}

type Order = {
  id: string
  order_number: number | null
  customer_id: string | null
  status: string
  items: { name: string; price: number; qty: number }[]
  total_amount: number | null
  cash_order?: boolean
  cash_collected?: boolean
  is_winback?: boolean
  delivery_day: string | null
  created_at: string
  delivery_instructions: string | null
  ship_full_name: string | null
  ship_phone: string | null
  ship_house_number: string | null
  ship_street: string | null
  ship_postcode: string | null
  // Set by the server when the order can't be delivered as it stands (e.g. no
  // postcode). Shown as a red "!" so it's chased before dispatch.
  address_issue?: string | null
  customer_name: string
  customer_email: string | null
  menu_windows: { week_start_date: string } | null
  fulfilled?: boolean
  cancelled?: boolean
  dpd_shipment_id?: string | null
  dpd_consignment_number?: string | null
  label_printed_at?: string | null
  // Manual override: treats this order as a Stoke/local delivery in the
  // hub (packing slip style, box/bag tallies, cook sheet region) even
  // though its postcode is outside Stoke — e.g. Derby/Nottingham orders
  // delivered by our own driver rather than DPD. Delivery fee charged to
  // the customer is unaffected by this flag.
  force_local_delivery?: boolean | null
}

// Shape returned by /api/admin/customer-orders — a trimmed-down order record
// for the order-history list in the customer detail modal.
type CustomerOrderHistoryItem = {
  id: string
  order_number: number | null
  status: string
  items: { name: string; price: number; qty: number }[]
  total_amount: number | null
  delivery_day: string | null
  created_at: string
  fulfilled?: boolean
  cancelled?: boolean
  menu_windows: { week_start_date: string } | null
}

// Whether an order should be treated as a Stoke/local delivery in the hub —
// either its postcode is in Stoke (ST prefix) or it's been manually
// flagged as local via force_local_delivery (see above).
const isStokeOrder = (o: Order) =>
  !!o.force_local_delivery || (o.ship_postcode || '').trim().toUpperCase().startsWith('ST')

type StokeRouteStop = {
  key: string
  name: string
  address: string
  postcode: string
  emails: string[]
  phones?: string[]
  orderCount: number
  lat: number
  lon: number
}

const STOKE_HQ = { lat: 53.025, lon: -2.175 }

const havKm = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) => {
  const R = 6371
  const dLat = ((b.lat - a.lat) * Math.PI) / 180
  const dLon = ((b.lon - a.lon) * Math.PI) / 180
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

const statusLabels: Record<string, string> = {
  imported: 'Imported order',
  redo: 'Redo — resend',
  manually_ordered: 'Placed by customer',
  auto_filled: 'Auto-filled',
  skipped: 'Skipped',
  signup_order: 'First order — signup',
  payg_order: 'Pay As You Go',
}

// New customers (their very first order) get the brand's own logo
// green; subscribers placing/getting auto-filled a repeat order get a
// softer sage green; PAYG (one-off, no account) gets a pastel pink -
// distinct at a glance without reading the label itself.
function orderTypePillStyle(status: string): React.CSSProperties {
  if (status === 'signup_order') return { background: '#1a2e1a', color: '#f5f0e8' }
  if (status === 'manually_ordered' || status === 'auto_filled')
    return { background: '#B2C2A3', color: '#2d3510' }
  if (status === 'payg_order') return { background: '#F7CAD0', color: '#7a2e42' }
  return {}
}

// Win-back orders (a customer who came back after cancelling) are amber, so
// they stand out from normal repeat orders.
const winbackPillStyle: React.CSSProperties = { background: '#F6C453', color: '#4a3200' }

// Cash orders (incl. cash-link orders) are purple so you can see at a glance
// who still owes cash: solid purple = still owes, soft purple = cash collected.
function cashPillStyle(collected: boolean): React.CSSProperties {
  return collected
    ? { background: '#E6DAF5', color: '#4b2a85' }
    : { background: '#6b3fb5', color: '#ffffff' }
}

const segmentFilters = [
  { key: 'skipped_week', label: 'Skipped this week' },
  { key: 'lapsed_30', label: 'Lapsed 30+' },
  { key: 'lapsed_60', label: 'Lapsed 60+' },
  { key: 'lapsed_90', label: 'Lapsed 90+' },
  { key: 'loyal', label: 'Loyal' },
  { key: 'new_this_week', label: 'New this week' },
  { key: 'win_back', label: 'Win-back' },
  { key: 'email_subscribed', label: 'Marketing opted-in' },
]

function money(n: number | null | undefined) {
  return `£${(n || 0).toFixed(2)}`
}

const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

function nextDateForWeekday(name: string): string {
  const targetIdx = WEEKDAY_NAMES.indexOf(name)
  const today = new Date()
  const diff = (targetIdx - today.getDay() + 7) % 7
  const target = new Date(today.getFullYear(), today.getMonth(), today.getDate() + diff)
  const y = target.getFullYear()
  const m = String(target.getMonth() + 1).padStart(2, '0')
  const d = String(target.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function getGreeting() {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

function initials(name: string | null) {
  if (!name) return '?'
  const parts = name.trim().split(/\s+/)
  return (parts[0]?.[0] || '') + (parts[1]?.[0] || '')
}

function StatusBadge({ status }: { status: string | null }) {
  const map: Record<string, { label: string; tone: 'active' | 'muted' | 'warn' }> = {
    active: { label: 'Active', tone: 'active' },
    cancelled: { label: 'Cancelled', tone: 'muted' },
    none: { label: 'PAYG', tone: 'warn' },
    incomplete: { label: 'Incomplete signup', tone: 'warn' },
  }
  const entry = map[status || 'none'] || { label: status || 'None', tone: 'muted' }
  return <span className={`pill pill-${entry.tone}`}>{entry.label}</span>
}


// Run async work over a list with limited concurrency, keeping result order.
async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T, i: number) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length)
  let next = 0
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++
      out[i] = await fn(items[i], i)
    }
  })
  await Promise.all(workers)
  return out
}

export default function AdminDashboard() {
  const [authenticated, setAuthenticated] = useState(false)
  const [checkingAuth, setCheckingAuth] = useState(true)
  const [password, setPassword] = useState('')
  const [loginError, setLoginError] = useState<string | null>(null)

  const [tab, setTab] = useState<
    | 'overview'
    | 'customers'
    | 'calendar'
    | 'requests'
    | 'orders'
    | 'cook-sheet'
    | 'delivery'
    | 'menu'
    | 'insights'
    | 'ops-hub'
    | 'costs'
    | 'bills'
    | 'extras'
    | 'creators'
    | 'email-marketing'
    | 'payment-issues'
  >('overview')
  const [analyticsView, setAnalyticsView] = useState<'business' | 'product'>('business')
  const [showEmailMarketing, setShowEmailMarketing] = useState(false)
  const [showShopifyImport, setShowShopifyImport] = useState(false)

  const [overview, setOverview] = useState<Overview | null>(null)
  const [homeRangePreset, setHomeRangePreset] = useState<
    'today' | 'yesterday' | '7d' | '30d' | '90d' | 'custom'
  >('today')
  const [homeFrom, setHomeFrom] = useState('')
  const [homeTo, setHomeTo] = useState('')
  const [showHomeDates, setShowHomeDates] = useState(false)
  const [showPrintDates, setShowPrintDates] = useState(false)
  const [showInsightsDates, setShowInsightsDates] = useState(false)
  const [customers, setCustomers] = useState<Customer[]>([])
  const [orders, setOrders] = useState<Order[]>([])
  // Orders older than the latest 500, for the Orders page only. Labels, packing
  // and the kitchen deliberately never see these, so they can't act on old orders.
  const [olderOrders, setOlderOrders] = useState<Order[]>([])
  const [olderOrdersStatus, setOlderOrdersStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle')
  const olderOrdersRun = useRef(0)
  const [segment, setSegment] = useState('all')
  const [customerSearch, setCustomerSearch] = useState('')
  const [customerDateField, setCustomerDateField] = useState<'signup' | 'last_order' | 'delivery_day'>(
    'signup'
  )
  const [customerDateFrom, setCustomerDateFrom] = useState('')
  const [customerDateTo, setCustomerDateTo] = useState('')
  const [customerSingleDate, setCustomerSingleDate] = useState('')
  const [showCustomerDateFilter, setShowCustomerDateFilter] = useState(false)
  const [klaviyoSyncStatus, setKlaviyoSyncStatus] = useState<'idle' | 'syncing' | 'done' | 'error'>(
    'idle'
  )
  const [klaviyoSyncResult, setKlaviyoSyncResult] = useState<{
    totalUniqueEmails: number
    synced: number
  } | null>(null)
  const [klaviyoSyncError, setKlaviyoSyncError] = useState<string | null>(null)
  const [testEmailAddress, setTestEmailAddress] = useState('')
  const [testEmailStatus, setTestEmailStatus] = useState<'idle' | 'sending' | 'done' | 'error'>(
    'idle'
  )
  const [testEmailError, setTestEmailError] = useState<string | null>(null)
  const [dpdTestStatus, setDpdTestStatus] = useState<'idle' | 'testing' | 'done'>('idle')
  const [dpdLookupPostcode, setDpdLookupPostcode] = useState('')
  const [dpdLookupTown, setDpdLookupTown] = useState('')
  const [dpdLookupStatus, setDpdLookupStatus] = useState<'idle' | 'loading' | 'done' | 'error'>(
    'idle'
  )
  const [dpdLookupServices, setDpdLookupServices] = useState<
    { description: string; networkCode: string }[]
  >([])
  const [dpdLookupError, setDpdLookupError] = useState<string | null>(null)
  const [printLabelsStatus, setPrintLabelsStatus] = useState<'idle' | 'working'>('idle')
  const [printLabelsProgress, setPrintLabelsProgress] = useState('')
  const [printLabelsError, setPrintLabelsError] = useState<string | null>(null)
  const [dpdTestResult, setDpdTestResult] = useState<{
    connected: boolean
    message: string
    keyPreview?: string
  } | null>(null)
  const [importStatus, setImportStatus] = useState<'idle' | 'parsing' | 'importing' | 'done' | 'error'>(
    'idle'
  )
  const [importSummary, setImportSummary] = useState<{
    totalRowsReceived: number
    consentedRows: number
    updatedExistingCustomers: number
    createdLeads: number
    skippedExplicitChoice: number
  } | null>(null)
  const [importError, setImportError] = useState<string | null>(null)
  const [importProgress, setImportProgress] = useState({ done: 0, total: 0 })
  const [marketingLeads, setMarketingLeads] = useState<
    { id: string; email: string; full_name: string | null; phone: string | null; source?: string | null; created_at?: string | null }[]
  >([])
  const [marketingLeadsLoaded, setMarketingLeadsLoaded] = useState(false)

  const [opsHub, setOpsHub] = useState<any>(null)
  const [opsHubLoaded, setOpsHubLoaded] = useState(false)
  const [newTaskText, setNewTaskText] = useState('')
  const [topSearchValue, setTopSearchValue] = useState('')
  const [showNotifications, setShowNotifications] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)

  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null)
  const [resendEmailType, setResendEmailType] = useState<'confirmation' | 'fulfilled'>(
    'confirmation'
  )
  const [resendEmailStatus, setResendEmailStatus] = useState<
    'idle' | 'sending' | 'done' | 'error'
  >('idle')
  const [resendEmailError, setResendEmailError] = useState<string | null>(null)
  const [dpdShipmentStatus, setDpdShipmentStatus] = useState<'idle' | 'creating' | 'error'>(
    'idle'
  )
  const [dpdShipmentError, setDpdShipmentError] = useState<string | null>(null)
  const [redoWindows, setRedoWindows] = useState<
    { id: string; delivery_day: string; week_start_date: string }[]
  >([])
  const [pastWindows, setPastWindows] = useState<
    { id: string; delivery_day: string; week_start_date: string }[]
  >([])
  const [redoWindowId, setRedoWindowId] = useState('')
  const [moveWindowId, setMoveWindowId] = useState('')
  const [moveStatus, setMoveStatus] = useState<'idle' | 'saving' | 'done'>('idle')
  const [moveError, setMoveError] = useState<string | null>(null)
  const [moveResult, setMoveResult] = useState<string | null>(null)
  const [redoItemNames, setRedoItemNames] = useState<string[]>([])
  const [redoStatus, setRedoStatus] = useState<'idle' | 'saving' | 'done'>('idle')
  const [redoError, setRedoError] = useState<string | null>(null)
  const [redoResult, setRedoResult] = useState<string | null>(null)
  const [dpdLabelStatus, setDpdLabelStatus] = useState<'idle' | 'loading' | 'error'>('idle')
  const [dpdLabelError, setDpdLabelError] = useState<string | null>(null)
  const [dpdLabelHtml, setDpdLabelHtml] = useState<string | null>(null)
  const [resetPasswordCustomer, setResetPasswordCustomer] = useState<{
    id: string
    name: string
  } | null>(null)
  const [newPasswordValue, setNewPasswordValue] = useState('')
  const [resetPasswordStatus, setResetPasswordStatus] = useState<
    'idle' | 'saving' | 'done' | 'error'
  >('idle')
  const [resetPasswordError, setResetPasswordError] = useState<string | null>(null)
  const [passwordCopied, setPasswordCopied] = useState(false)
  const [editEmailCustomer, setEditEmailCustomer] = useState<{
    id: string
    name: string
  } | null>(null)
  const [editCustomerEmailValue, setEditCustomerEmailValue] = useState('')
  const [editCustomerEmailStatus, setEditCustomerEmailStatus] = useState<
    'idle' | 'saving' | 'done' | 'error'
  >('idle')
  const [editCustomerEmailError, setEditCustomerEmailError] = useState<string | null>(null)
  const [viewCustomerDetail, setViewCustomerDetail] = useState<Customer | null>(null)
  const [customerOrderHistory, setCustomerOrderHistory] = useState<CustomerOrderHistoryItem[]>([])
  const [customerOrderHistoryLoading, setCustomerOrderHistoryLoading] = useState(false)
  const [editDeliveryCustomer, setEditDeliveryCustomer] = useState<{
    id: string
    name: string
  } | null>(null)
  const [editDeliveryPrimaryDay, setEditDeliveryPrimaryDay] = useState<'Sunday' | 'Wednesday'>(
    'Sunday'
  )
  const [editDeliveryPerWeek, setEditDeliveryPerWeek] = useState<1 | 2>(1)
  const [editDeliveryStandingSize, setEditDeliveryStandingSize] = useState<number>(4)
  const [editDeliverySecondSize, setEditDeliverySecondSize] = useState<number>(4)
  const [editDeliveryStatus, setEditDeliveryStatus] = useState<
    'idle' | 'saving' | 'done' | 'error'
  >('idle')
  const [editDeliveryError, setEditDeliveryError] = useState<string | null>(null)
  const [cancelNextOrderStatus, setCancelNextOrderStatus] = useState<
    'idle' | 'cancelling' | 'done' | 'error'
  >('idle')
  const [cancelNextOrderResult, setCancelNextOrderResult] = useState<string | null>(null)
  const [cancelSubscriptionStatus, setCancelSubscriptionStatus] = useState<
    'idle' | 'cancelling' | 'done' | 'error'
  >('idle')
  const [cancelSubscriptionResult, setCancelSubscriptionResult] = useState<string | null>(null)
  const [orderDetail, setOrderDetail] = useState<any>(null)
  const [orderDetailLoading, setOrderDetailLoading] = useState(false)
  const [addrEdit, setAddrEdit] = useState<{ house: string; street: string; postcode: string; future: boolean } | null>(null)
  const [editingItems, setEditingItems] = useState<{ name: string; price: number; qty: number }[]>(
    []
  )
  const [itemsEditMode, setItemsEditMode] = useState(false)
  const [editingDeliveryDay, setEditingDeliveryDay] = useState('')
  const [orderActionStatus, setOrderActionStatus] = useState<'idle' | 'saving' | 'error'>('idle')
  const [orderActionError, setOrderActionError] = useState<string | null>(null)
  const [chargeAmountInput, setChargeAmountInput] = useState('')
  const [editEmailInput, setEditEmailInput] = useState('')
  const [orderSearch, setOrderSearch] = useState('')
  const [ordersView, setOrdersView] = useState<'orders' | 'skipped'>('orders')
  const [showOrdersDates, setShowOrdersDates] = useState(false)
  const [orderStateFilter, setOrderStateFilter] = useState<'all' | 'live' | 'skipped' | 'cancelled' | 'cash'>('all')
  const [loading, setLoading] = useState(false)

  const [showAddOrder, setShowAddOrder] = useState(false)
  const [showBulkImport, setShowBulkImport] = useState(false)
  const [bulkImportWindowId, setBulkImportWindowId] = useState('')
  const [bulkImportText, setBulkImportText] = useState('')
  const [bulkImportStatus, setBulkImportStatus] = useState<'idle' | 'saving' | 'done' | 'error'>(
    'idle'
  )
  const [bulkImportError, setBulkImportError] = useState<string | null>(null)
  const [bulkImportCount, setBulkImportCount] = useState(0)
  const [addOrderForm, setAddOrderForm] = useState({
    customerName: '',
    customerEmail: '',
    phone: '',
    houseNumber: '',
    street: '',
    postcode: '',
    deliveryInstructions: '',
    windowId: '',
    totalAmount: '',
  })
  const [addOrderMenuItems, setAddOrderMenuItems] = useState<
    { name: string; price: number; category: string }[]
  >([])
  const [addOrderQuantities, setAddOrderQuantities] = useState<Record<string, number>>({})
  const [addOrderMenuLoading, setAddOrderMenuLoading] = useState(false)
  const [addOrderStatus, setAddOrderStatus] = useState<'idle' | 'saving' | 'error'>('idle')
  const [addOrderError, setAddOrderError] = useState<string | null>(null)
  const [repeatWeekly, setRepeatWeekly] = useState(false)
  const [repeatMode, setRepeatMode] = useState<'auto_charge' | 'manual' | 'send_link'>('manual')
  const [repeatDeliveryDay, setRepeatDeliveryDay] = useState<'Wednesday' | 'Sunday'>('Wednesday')
  const [repeatStatus, setRepeatStatus] = useState<'idle' | 'saving' | 'done' | 'error'>('idle')
  const [repeatError, setRepeatError] = useState<string | null>(null)
  const [editingRecurringOrderId, setEditingRecurringOrderId] = useState<string | null>(null)
  const [lastRecurringSaveWasEdit, setLastRecurringSaveWasEdit] = useState(false)
  const [recurringOrdersList, setRecurringOrdersList] = useState<any[]>([])
  const [showRecurringOrdersList, setShowRecurringOrdersList] = useState(false)
  const [fillManualStatus, setFillManualStatus] = useState<string | null>(null)
  const [fillManualBusyId, setFillManualBusyId] = useState<string | null>(null)

  const [menuItems, setMenuItems] = useState<
    { id: string; name: string; category: string | null; price: number | null; ingredients?: string | null; allergens?: string | null; protein?: string | null }[]
  >([])
  const [lastDrop, setLastDrop] = useState<Record<string, { date: string; sold: Record<string, number> }>>({})
  const [allergenDrafts, setAllergenDrafts] = useState<Record<string, string>>({})
  const [ingredientDrafts, setIngredientDrafts] = useState<Record<string, string>>({})
  const [ingredientSavedId, setIngredientSavedId] = useState<string | null>(null)
  const [menuWindows, setMenuWindows] = useState<
    { id: string; delivery_day: string; week_start_date: string }[]
  >([])
  const [selectedByWindow, setSelectedByWindow] = useState<Record<string, string[]>>({})
  const [menuLoaded, setMenuLoaded] = useState(false)
  const [togglingItem, setTogglingItem] = useState<string | null>(null)

  const [mapPoints, setMapPoints] = useState<
    { postcode: string; count: number; lat: number; lon: number }[]
  >([])
  const [mapLoaded, setMapLoaded] = useState(false)
  const [mapDateFilter, setMapDateFilter] = useState('')

  const [topDishes, setTopDishes] = useState<{ name: string; qty: number; revenue: number }[]>([])
  const [topDishesPeriod, setTopDishesPeriod] = useState<'week' | 'month' | 'all'>('week')
  const [topDishesLoaded, setTopDishesLoaded] = useState(false)
  const [copiedListKey, setCopiedListKey] = useState<string | null>(null)
  const [emailWindowOptions, setEmailWindowOptions] = useState<
    { id: string; delivery_day: string; week_start_date: string }[]
  >([])
  const [selectedEmailWindowId, setSelectedEmailWindowId] = useState('')
  const [emailWindowCopyStatus, setEmailWindowCopyStatus] = useState<
    'idle' | 'loading' | 'copied'
  >('idle')
  const [emailWindowCopyCount, setEmailWindowCopyCount] = useState<number | null>(null)
  const [lateOrderLinkCopied, setLateOrderLinkCopied] = useState(false)
  const [dishPairs, setDishPairs] = useState<{ dishA: string; dishB: string; count: number }[]>([])
  const [dishPairsLoaded, setDishPairsLoaded] = useState(false)
  const [productDishes, setProductDishes] = useState<
    {
      name: string
      orders: number
      unitsSold: number
      revenue: number
      attachmentRate: number
      repeatPurchasePct: number | null
      firstOrderPct: number | null
    }[]
  >([])
  const [productDashboardLoaded, setProductDashboardLoaded] = useState(false)

  const [insightsPeriod, setInsightsPeriod] = useState<
    'today' | 'week' | 'month' | 'all' | 'custom'
  >('week')
  const [insightsCustomFrom, setInsightsCustomFrom] = useState('')
  const [insightsCustomTo, setInsightsCustomTo] = useState('')
  const [nextDelivery, setNextDelivery] = useState<{
    date: string
    dayName: string
    totalOrders: number
    totalMeals: number
    revenue: number
    avgOrderValue: number
    avgMealsPerOrder: number
    subscriptionOrders: number
    paygOrders: number
    topDishes: { name: string; qty: number }[]
    proteinBreakdown: { protein: string; qty: number }[]
  } | null>(null)
  const [insightsCustomerSummary, setInsightsCustomerSummary] = useState<{
    newCustomers: number
    returningCustomers: number
    repeatPurchaseRate: number
    avgReorderDays: number | null
    activeSubscriptions: number
    customersWithOrders: number
  } | null>(null)
  const [insightsFinancial, setInsightsFinancial] = useState<{
    revenue: number
    ordersCount: number
    deliveryCostEstimate: number
  } | null>(null)
  const [insightsAlerts, setInsightsAlerts] = useState<{
    failedPaymentsCount: number
    lowSellingDishes: { name: string; qty: number }[]
  } | null>(null)
  const [insightsOverviewLoaded, setInsightsOverviewLoaded] = useState(false)
  const leafletMapRef = useRef<HTMLDivElement>(null)
  const leafletInstanceRef = useRef<any>(null)

  const [topAlertsCount, setTopAlertsCount] = useState(0)
  const [requestsWaiting, setRequestsWaiting] = useState(0)
  useEffect(() => {
    fetch('/api/admin/requests', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => j && typeof j.waiting === 'number' && setRequestsWaiting(j.waiting))
      .catch(() => {})
  }, [])
  const [paymentFailures, setPaymentFailures] = useState<any[]>([])
  const [paymentFailuresLoaded, setPaymentFailuresLoaded] = useState(false)
  const [paymentFailureUpdating, setPaymentFailureUpdating] = useState<string | null>(null)
  const [paymentFailureCharging, setPaymentFailureCharging] = useState<string | null>(null)
  const [paymentFailureDeleting, setPaymentFailureDeleting] = useState<string | null>(null)
  const [paymentFailureMessage, setPaymentFailureMessage] = useState<Record<string, string>>({})

  const checkAuthAndLoad = async () => {
    setCheckingAuth(true)
    const res = await fetch('/api/admin/overview', { cache: 'no-store' })
    if (res.status === 401) {
      setAuthenticated(false)
      setCheckingAuth(false)
      return
    }
    setAuthenticated(true)
    setCheckingAuth(false)
    const data = await res.json()
    setOverview(data)

    await refetchPaymentFailures()
  }

  const loadOverview = async (from?: string, to?: string) => {
    try {
      const qs = from ? `?from=${from}&to=${to || from}` : ''
      const res = await fetch(`/api/admin/overview${qs}`, { cache: 'no-store' })
      if (res.status === 401) {
        setAuthenticated(false)
        return
      }
      if (res.ok) setOverview(await res.json())
    } catch {}
  }

  const [showHomePresets, setShowHomePresets] = useState(false)
  // The date chip shows the dates the tiles are covering ("10 Nov" or "4 – 10 Nov").
  const homeRangeLabel = () => {
    const r = homeRangeDates()
    const f = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
    return r.from === r.to ? f(r.from) : `${f(r.from)} – ${f(r.to)}`
  }

  const homeRangeDates = (): { from: string; to: string } => {
    const iso = (d: Date) => d.toISOString().slice(0, 10)
    const today = new Date()
    if (homeRangePreset === 'custom' && homeFrom)
      return { from: homeFrom, to: homeTo || homeFrom }
    if (homeRangePreset === 'yesterday') {
      const y = new Date(today)
      y.setDate(y.getDate() - 1)
      return { from: iso(y), to: iso(y) }
    }
    const days =
      homeRangePreset === '7d'
        ? 6
        : homeRangePreset === '30d'
          ? 29
          : homeRangePreset === '90d'
            ? 89
            : 0
    const start = new Date(today)
    start.setDate(start.getDate() - days)
    return { from: iso(start), to: iso(today) }
  }

  useEffect(() => {
    if (!authenticated || tab !== 'overview') return
    const r = homeRangeDates()
    loadOverview(r.from, r.to)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [homeRangePreset, homeFrom, homeTo, tab, authenticated])

  useEffect(() => {
    checkAuthAndLoad()
  }, [])

  const login = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoginError(null)
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    })
    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      setLoginError(data.error || 'Login failed')
      return
    }
    setAuthenticated(true)
    checkAuthAndLoad()
  }

  const loadCustomers = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/customers', { cache: 'no-store' })
      if (res.status === 401) {
        setAuthenticated(false)
        return
      }
      if (!res.ok) {
        setCustomers([])
        return
      }
      const data = await res.json()
      setCustomers(data.customers || [])
    } catch {
      setCustomers([])
    } finally {
      setLoading(false)
    }
  }

  const loadMarketingLeads = async () => {
    try {
      const res = await fetch('/api/admin/marketing-leads', { cache: 'no-store' })
      if (res.status === 401) {
        setAuthenticated(false)
        return
      }
      if (!res.ok) {
        setMarketingLeadsLoaded(true)
        return
      }
      const data = await res.json()
      setMarketingLeads(data.leads || [])
      setMarketingLeadsLoaded(true)
    } catch {
      setMarketingLeadsLoaded(true)
    }
  }

  const loadOrders = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/orders', { cache: 'no-store' })
      if (res.status === 401) {
        setAuthenticated(false)
        return
      }
      if (!res.ok) {
        setOrders([])
        return
      }
      const data = await res.json()
      setOrders(data.orders || [])
      if (tab === 'orders') loadOlderOrders(data.orders?.length || 0, !!data.hasMore)
      else setOlderOrdersStatus('idle')
    } catch {
      setOrders([])
    } finally {
      setLoading(false)
    }
  }

  const loadOlderOrders = async (offset: number, hasMore: boolean) => {
    const run = ++olderOrdersRun.current
    setOlderOrdersStatus('loading')
    const found: Order[] = []
    try {
      while (hasMore) {
        const res = await fetch(`/api/admin/orders?offset=${offset}`, { cache: 'no-store' })
        if (!res.ok) throw new Error()
        const data = await res.json()
        if (run !== olderOrdersRun.current) return
        found.push(...data.orders)
        offset += data.orders.length
        hasMore = data.hasMore
      }
      setOlderOrders(found)
      setOlderOrdersStatus('done')
    } catch {
      if (run === olderOrdersRun.current) setOlderOrdersStatus('error')
    }
  }

  const loadCustomerOrderHistory = async (customerId: string) => {
    setCustomerOrderHistoryLoading(true)
    setCustomerOrderHistory([])
    try {
      const res = await fetch(`/api/admin/customer-orders?customer_id=${encodeURIComponent(customerId)}`, {
        cache: 'no-store',
      })
      if (!res.ok) return
      const data = await res.json()
      setCustomerOrderHistory(data.orders || [])
    } catch {
      setCustomerOrderHistory([])
    } finally {
      setCustomerOrderHistoryLoading(false)
    }
  }

  const openCustomerDetail = (c: Customer) => {
    setViewCustomerDetail(c)
    setDiscountNote(null)
    loadCustomerOrderHistory(c.id)
  }

  const loadAddOrderMenuItems = async (windowId: string) => {
    setAddOrderMenuItems([])
    setAddOrderQuantities({})
    if (!windowId) return
    setAddOrderMenuLoading(true)
    try {
      const res = await fetch(`/api/admin/window-menu-items?windowId=${windowId}`, {
        cache: 'no-store',
      })
      const data = await res.json()
      setAddOrderMenuItems(data.items || [])
    } catch {
      setAddOrderMenuItems([])
    }
    setAddOrderMenuLoading(false)
  }

  const submitManualOrder = async (e: React.FormEvent) => {
    e.preventDefault()
    setAddOrderStatus('saving')
    setAddOrderError(null)

    const items = Object.entries(addOrderQuantities)
      .filter(([, qty]) => qty > 0)
      .map(([name, qty]) => {
        const menuItem = addOrderMenuItems.find((m) => m.name === name)
        return { name, qty, price: menuItem?.price || 0 }
      })

    if (items.length === 0) {
      setAddOrderError('Pick at least one dish and set its quantity.')
      setAddOrderStatus('error')
      return
    }

    const selectedWindow = emailWindowOptions.find((w) => w.id === addOrderForm.windowId)
    const deliveryDayLabel = selectedWindow
      ? `${selectedWindow.delivery_day} — ${new Date(selectedWindow.week_start_date).toLocaleDateString('en-GB')}`
      : ''

    const res = await fetch('/api/admin/manual-order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: addOrderForm.customerName,
        customerEmail: addOrderForm.customerEmail,
        phone: addOrderForm.phone,
        houseNumber: addOrderForm.houseNumber,
        street: addOrderForm.street,
        postcode: addOrderForm.postcode,
        deliveryInstructions: addOrderForm.deliveryInstructions,
        menuWindowId: addOrderForm.windowId,
        deliveryDay: deliveryDayLabel,
        totalAmount: addOrderForm.totalAmount,
        items,
      }),
    })

    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      setAddOrderError(data.error || 'Something went wrong saving this order.')
      setAddOrderStatus('error')
      return
    }

    setAddOrderStatus('idle')
    setShowAddOrder(false)
    setAddOrderForm({
      customerName: '',
      customerEmail: '',
      phone: '',
      houseNumber: '',
      street: '',
      postcode: '',
      deliveryInstructions: '',
      windowId: '',
      totalAmount: '',
    })
    setAddOrderMenuItems([])
    setAddOrderQuantities({})
    loadOrders()
  }

  const parseBulkImportItems = (itemsText: string) => {
    return itemsText
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((line) => {
        const match = line.match(/^(\d+)\s*x\s*(.+?)(?:\s*@\s*([\d.]+))?$/i)
        if (match) {
          return {
            qty: Number(match[1]),
            name: match[2].trim(),
            price: match[3] ? Number(match[3]) : 0,
          }
        }
        return { qty: 1, name: line, price: 0 }
      })
  }

  const submitBulkImport = async () => {
    setBulkImportStatus('saving')
    setBulkImportError(null)

    const selectedWindow = emailWindowOptions.find((w) => w.id === bulkImportWindowId)
    const deliveryDay = selectedWindow?.delivery_day || null

    const lines = bulkImportText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)

    const orders: any[] = []
    for (const line of lines) {
      const parts = line.split('|').map((p) => p.trim())
      if (parts.length < 6) {
        setBulkImportError(`This line doesn't have all 6 fields: "${line}"`)
        setBulkImportStatus('error')
        return
      }
      const [customerName, phone, houseNumber, street, postcode, totalAmount, itemsText] = parts
      orders.push({
        customerName,
        phone,
        houseNumber,
        street,
        postcode,
        totalAmount,
        items: parseBulkImportItems(itemsText || ''),
      })
    }

    try {
      const res = await fetch('/api/admin/bulk-import-orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ menuWindowId: bulkImportWindowId, deliveryDay, orders }),
      })
      const data = await res.json()
      if (!res.ok) {
        setBulkImportError(data.error || 'Something went wrong')
        setBulkImportStatus('error')
        return
      }
      setBulkImportCount(data.count || 0)
      setBulkImportStatus('done')
      setBulkImportText('')
      loadOrders()
    } catch {
      setBulkImportError('Network error — please try again')
      setBulkImportStatus('error')
    }
  }

  const loadRecurringOrders = async () => {
    try {
      const res = await fetch('/api/admin/recurring-manual-orders', { cache: 'no-store' })
      if (!res.ok) return
      const data = await res.json()
      setRecurringOrdersList(data.recurringOrders || [])
    } catch {
      // non-critical
    }
  }

  const startEditRecurringOrder = async (r: any) => {
    setShowAddOrder(true)
    setRepeatWeekly(true)
    setEditingRecurringOrderId(r.id)
    setRepeatStatus('idle')
    setRepeatError(null)
    setAddOrderForm((f) => ({
      ...f,
      customerName: r.customer_name || '',
      customerEmail: r.email || '',
      phone: r.phone || '',
      postcode: r.postcode || '',
      totalAmount: r.total_amount != null ? String(r.total_amount) : '',
    }))
    setRepeatDeliveryDay(r.delivery_day)
    setRepeatMode(r.repeat_mode)

    let windows = emailWindowOptions
    if (windows.length === 0) {
      try {
        const res = await fetch('/api/admin/emails-by-window', { cache: 'no-store' })
        const data = await res.json()
        windows = data.windows || []
        setEmailWindowOptions(windows)
      } catch {
        windows = []
      }
    }
    const nearestWindow = windows.find((w) => w.delivery_day === r.delivery_day)
    if (nearestWindow) {
      setAddOrderForm((f) => ({ ...f, windowId: nearestWindow.id }))
      await loadAddOrderMenuItems(nearestWindow.id)
      // loadAddOrderMenuItems clears quantities and only knows this week's
      // real menu — carry the saved items over regardless, and add any of
      // them that have since rotated off the menu so they still show up
      // to edit or remove instead of silently vanishing from the picker.
      setAddOrderMenuItems((prev) => {
        const existingNames = new Set(prev.map((m) => m.name))
        const missing = (r.items || [])
          .filter((it: any) => !existingNames.has(it.name))
          .map((it: any) => ({ name: it.name, price: it.price || 0 }))
        return [...prev, ...missing]
      })
    }
    setAddOrderQuantities(
      Object.fromEntries((r.items || []).map((it: any) => [it.name, it.qty]))
    )
  }

  const cancelEditRecurringOrder = () => {
    setEditingRecurringOrderId(null)
    setRepeatWeekly(false)
    setAddOrderQuantities({})
    setRepeatStatus('idle')
    setRepeatError(null)
  }

  const toggleRecurringOrderActive = async (id: string, active: boolean) => {
    await fetch('/api/admin/recurring-manual-orders', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, active }),
    })
    loadRecurringOrders()
  }

  const deleteRecurringOrder = async (r: any) => {
    if (!window.confirm(`Delete the recurring order for ${r.customer_name || 'this customer'}? It stops for good. Orders already made from it stay in Orders.`)) return
    const res = await fetch('/api/admin/recurring-manual-orders', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: r.id }),
    })
    if (!res.ok) alert('Could not delete this recurring order')
    loadRecurringOrders()
  }

  const setupRecurringOrder = async () => {
    setRepeatStatus('saving')
    setRepeatError(null)

    const items = Object.entries(addOrderQuantities)
      .filter(([, qty]) => qty > 0)
      .map(([name, qty]) => {
        const menuItem = addOrderMenuItems.find((m) => m.name === name)
        return { name, qty, price: menuItem?.price || 0 }
      })

    try {
      const res = await fetch('/api/admin/recurring-manual-orders', {
        method: editingRecurringOrderId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(editingRecurringOrderId ? { id: editingRecurringOrderId } : {}),
          customerName: addOrderForm.customerName,
          email: addOrderForm.customerEmail,
          phone: addOrderForm.phone,
          postcode: addOrderForm.postcode,
          deliveryDay: repeatDeliveryDay,
          items,
          totalAmount: Number(addOrderForm.totalAmount) || 0,
          repeatMode,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setRepeatError(data.error || 'Something went wrong setting this up.')
        setRepeatStatus('error')
        return
      }
      setRepeatStatus('done')
      setLastRecurringSaveWasEdit(!!editingRecurringOrderId)
      setEditingRecurringOrderId(null)
      loadRecurringOrders()
    } catch {
      setRepeatError('Network error — please try again')
      setRepeatStatus('error')
    }
  }

  const loadMenu = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/menu', { cache: 'no-store' })
      if (res.status === 401) {
        setAuthenticated(false)
        return
      }
      if (!res.ok) {
        setMenuLoaded(true)
        return
      }
      const data = await res.json()
      setMenuItems(data.menuItems || [])
      setMenuWindows(data.windows || [])
      setSelectedByWindow(data.selectedByWindow || {})
      setLastDrop(data.lastDrop || {})
      setMenuLoaded(true)
    } catch {
      setMenuLoaded(true)
    } finally {
      setLoading(false)
    }
  }

  const saveIngredients = async (itemId: string, text: string, allergenText: string) => {
    const res = await fetch('/api/admin/menu', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ menuItemId: itemId, ingredients: text, allergens: allergenText }),
    })
    if (!res.ok) {
      alert('Could not save the ingredients')
      return
    }
    const cleanedAllergens = allergenText
      .split(/[;,]/)
      .map((a) => a.trim().toLowerCase())
      .filter(Boolean)
      .join('; ')
    setMenuItems((prev) =>
      prev.map((m) => (m.id === itemId ? { ...m, ingredients: text.trim() || null, allergens: cleanedAllergens || null } : m))
    )
    setAllergenDrafts((prev) => {
      const next = { ...prev }
      delete next[itemId]
      return next
    })
    setIngredientDrafts((prev) => {
      const next = { ...prev }
      delete next[itemId]
      return next
    })
    setIngredientSavedId(itemId)
    setTimeout(() => setIngredientSavedId((c) => (c === itemId ? null : c)), 2000)
  }

  const fillMenuToRule = async (windowId: string) => {
    const post = (action: string) =>
      fetch('/api/admin/menu', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ menuWindowId: windowId, action }),
      })
    const previewRes = await post('plan')
    const preview = await previewRes.json().catch(() => ({}))
    if (!previewRes.ok) {
      window.alert(preview.error || 'Could not build the menu')
      return
    }
    if (!preview.add?.length && !preview.remove?.length) {
      window.alert('This menu already matches the rule.')
      return
    }
    const lines = [
      ...(preview.add || []).map((a: { name: string }) => `+ ${a.name}`),
      ...(preview.remove || []).map((r: { name: string }) => `- ${r.name}`),
    ]
    if (!window.confirm(`Fill this menu to the rule?\n\n${lines.join('\n')}`)) return
    const res = await post('fill_to_rule')
    if (!res.ok) {
      const err = await res.json().catch(() => ({}))
      window.alert(err.error || 'Could not save the menu')
    }
    await loadMenu()
  }

  const toggleMenuItem = async (windowId: string, itemId: string, currentlyOn: boolean) => {
    setTogglingItem(`${windowId}-${itemId}`)

    // Optimistic update so the toggle feels instant — reverted below if
    // the request actually fails.
    setSelectedByWindow((prev) => {
      const current = prev[windowId] || []
      return {
        ...prev,
        [windowId]: currentlyOn
          ? current.filter((id) => id !== itemId)
          : [...current, itemId],
      }
    })

    const res = await fetch('/api/admin/menu', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        menuWindowId: windowId,
        menuItemId: itemId,
        action: currentlyOn ? 'remove' : 'add',
      }),
    })

    if (!res.ok) {
      // Revert on failure
      setSelectedByWindow((prev) => {
        const current = prev[windowId] || []
        return {
          ...prev,
          [windowId]: currentlyOn
            ? [...current, itemId]
            : current.filter((id) => id !== itemId),
        }
      })
    }

    setTogglingItem(null)
  }

  const loadMapPoints = async (dateFilter?: string) => {
    setLoading(true)
    try {
      const url = dateFilter
        ? `/api/admin/order-locations?date=${dateFilter}`
        : '/api/admin/order-locations'
      const res = await fetch(url, { cache: 'no-store' })
      if (res.status === 401) {
        setAuthenticated(false)
        return
      }
      if (!res.ok) {
        setMapPoints([])
        setMapLoaded(true)
        return
      }
      const data = await res.json()
      setMapPoints(data.points || [])
      setMapLoaded(true)
    } catch {
      setMapPoints([])
      setMapLoaded(true)
    } finally {
      setLoading(false)
    }
  }

  const loadTopDishes = async (period: 'week' | 'month' | 'all') => {
    setLoading(true)
    try {
      const res = await fetch(`/api/admin/top-dishes?period=${period}`, { cache: 'no-store' })
      if (res.status === 401) {
        setAuthenticated(false)
        return
      }
      if (!res.ok) {
        setTopDishes([])
        setTopDishesLoaded(true)
        return
      }
      const data = await res.json()
      setTopDishes(data.dishes || [])
      setTopDishesLoaded(true)
    } catch {
      setTopDishes([])
      setTopDishesLoaded(true)
    } finally {
      setLoading(false)
    }
  }

  const loadDishPairs = async () => {
    try {
      const res = await fetch('/api/admin/dish-pairs', { cache: 'no-store' })
      if (res.status === 401) {
        setAuthenticated(false)
        return
      }
      if (!res.ok) {
        setDishPairs([])
        setDishPairsLoaded(true)
        return
      }
      const data = await res.json()
      setDishPairs(data.pairs || [])
      setDishPairsLoaded(true)
    } catch {
      setDishPairs([])
      setDishPairsLoaded(true)
    }
  }

  const loadProductDashboard = async () => {
    try {
      const res = await fetch('/api/admin/product-dashboard', { cache: 'no-store' })
      if (res.status === 401) {
        setAuthenticated(false)
        return
      }
      if (!res.ok) {
        setProductDishes([])
        setProductDashboardLoaded(true)
        return
      }
      const data = await res.json()
      setProductDishes(data.dishes || [])
      setProductDashboardLoaded(true)
    } catch {
      setProductDishes([])
      setProductDashboardLoaded(true)
    }
  }

  const loadInsightsOverview = async (
    period: typeof insightsPeriod,
    customFrom?: string,
    customTo?: string
  ) => {
    try {
      let url = `/api/admin/insights-overview?period=${period}`
      if (period === 'custom' && customFrom) {
        url += `&from=${customFrom}${customTo ? `&to=${customTo}` : ''}`
      }
      const res = await fetch(url, { cache: 'no-store' })
      if (res.status === 401) {
        setAuthenticated(false)
        return
      }
      if (!res.ok) {
        setInsightsOverviewLoaded(true)
        return
      }
      const data = await res.json()
      setNextDelivery(data.nextDelivery || null)
      setInsightsCustomerSummary(data.customerSummary || null)
      setInsightsFinancial(data.financial || null)
      setInsightsAlerts(data.alerts || null)
      setInsightsOverviewLoaded(true)
    } catch {
      setInsightsOverviewLoaded(true)
    }
  }

  const loadOpsHub = async () => {
    try {
      const res = await fetch('/api/admin/ops-hub', { cache: 'no-store' })
      if (res.status === 401) {
        setAuthenticated(false)
        return
      }
      if (!res.ok) {
        setOpsHubLoaded(true)
        return
      }
      const data = await res.json()
      setOpsHub(data)
      setOpsHubLoaded(true)
    } catch {
      setOpsHubLoaded(true)
    }
  }

  const postOpsAction = async (action: string, payload?: any) => {
    if (!opsHub?.nextWindow?.id) return
    try {
      const res = await fetch('/api/admin/ops-hub', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ menuWindowId: opsHub.nextWindow.id, action, payload }),
      })
      if (!res.ok) return
      const data = await res.json()
      setOpsHub((prev: any) => (prev ? { ...prev, opsStatus: data.opsStatus } : prev))
    } catch {
      // Silent failure is acceptable here — the toggle just won't stick,
      // and the next full reload will show the real persisted state.
    }
  }

  const generateSecurePassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%'
    let pw = ''
    const randomValues = new Uint32Array(14)
    crypto.getRandomValues(randomValues)
    for (let i = 0; i < 14; i++) {
      pw += chars[randomValues[i] % chars.length]
    }
    return pw
  }

  const openResetPassword = (customerId: string, customerName: string) => {
    setResetPasswordCustomer({ id: customerId, name: customerName })
    setNewPasswordValue(generateSecurePassword())
    setResetPasswordStatus('idle')
    setResetPasswordError(null)
    setPasswordCopied(false)
  }

  const openEditCustomerEmail = (customerId: string, customerName: string, currentEmail: string) => {
    setEditEmailCustomer({ id: customerId, name: customerName })
    setEditCustomerEmailValue(currentEmail)
    setEditCustomerEmailStatus('idle')
    setEditCustomerEmailError(null)
  }

  const submitCustomerEmailEdit = async () => {
    if (!editEmailCustomer) return
    setEditCustomerEmailStatus('saving')
    setEditCustomerEmailError(null)
    try {
      const res = await fetch('/api/admin/edit-customer-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerId: editEmailCustomer.id,
          newEmail: editCustomerEmailValue,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setEditCustomerEmailError(data.error || 'Something went wrong')
        setEditCustomerEmailStatus('error')
        return
      }
      setEditCustomerEmailStatus('done')
      loadCustomers()
    } catch {
      setEditCustomerEmailError('Network error — please try again')
      setEditCustomerEmailStatus('error')
    }
  }

  const openEditDelivery = (customer: Customer) => {
    setEditDeliveryCustomer({ id: customer.id, name: customer.full_name || 'this customer' })
    setEditDeliveryPrimaryDay((customer.standing_delivery_day as 'Sunday' | 'Wednesday') || 'Sunday')
    setEditDeliveryPerWeek((customer.deliveries_per_week as 1 | 2) || 1)
    setEditDeliveryStandingSize(customer.standing_plan_size || 4)
    setEditDeliverySecondSize(customer.second_plan_size || customer.standing_plan_size || 4)
    setEditDeliveryStatus('idle')
    setEditDeliveryError(null)
    setCancelNextOrderStatus('idle')
    setCancelNextOrderResult(null)
    setCancelSubscriptionStatus('idle')
    setCancelSubscriptionResult(null)
  }

  // Toggles a customer's skip-next-order flag from admin - hits the exact
  // same skip_next_order field the customer's own dashboard button does,
  // so it's indistinguishable from them having done it themselves.
  const [skipNextLoading, setSkipNextLoading] = useState(false)
  const handleToggleSkipNext = async (customerId: string, currentValue: boolean) => {
    setSkipNextLoading(true)
    const newValue = !currentValue
    try {
      const res = await fetch('/api/admin/customers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customerId, skip: newValue }),
      })
      if (res.ok) {
        setCustomers((prev) => prev.map((c) => (c.id === customerId ? { ...c, skip_next_order: newValue } : c)))
        setViewCustomerDetail((prev) => (prev && prev.id === customerId ? { ...prev, skip_next_order: newValue } : prev))
      }
    } finally {
      setSkipNextLoading(false)
    }
  }

  // Gives (or removes) a one-off 40% / 20% discount on a customer's next
  // order. The server stores it in the fields every charge path reads, so
  // the checkout price and the amount actually charged always match.
  const [discountLoading, setDiscountLoading] = useState(false)
  const [discountNote, setDiscountNote] = useState<string | null>(null)
  const handleSetDiscount = async (customerId: string, percent: 0 | 20 | 40) => {
    setDiscountLoading(true)
    setDiscountNote(null)
    try {
      const res = await fetch('/api/admin/customers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customerId, discountPercent: percent }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setDiscountNote(data.error || 'Could not update the discount')
        return
      }
      const patch = {
        winback_discount_pending: !!data.customer?.winback_discount_pending,
        bonus_discount_orders_remaining: data.customer?.bonus_discount_orders_remaining || 0,
      }
      setCustomers((prev) => prev.map((c) => (c.id === customerId ? { ...c, ...patch } : c)))
      setViewCustomerDetail((prev) => (prev && prev.id === customerId ? { ...prev, ...patch } : prev))
      setDiscountNote(
        data.alreadyTwentyPercent
          ? 'Already gets 20% off — their first 5 orders are 20% off.'
          : percent === 0
            ? 'Discount removed.'
            : `${percent}% off added to their next order.`
      )
    } finally {
      setDiscountLoading(false)
    }
  }

  // Permanent discount: 20% or 40% off every order from now on (or remove).
  const [permLoading, setPermLoading] = useState(false)
  const [permNote, setPermNote] = useState<string | null>(null)
  const handleSetPermanent = async (customerId: string, percent: 0 | 20 | 40) => {
    setPermLoading(true)
    setPermNote(null)
    try {
      const res = await fetch('/api/admin/customers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customerId, permanentPercent: percent }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setPermNote(data.error || 'Could not update the permanent discount')
        return
      }
      const patch = { permanent_discount_percent: data.customer?.permanent_discount_percent || 0 }
      setCustomers((prev) => prev.map((c) => (c.id === customerId ? { ...c, ...patch } : c)))
      setViewCustomerDetail((prev) => (prev && prev.id === customerId ? { ...prev, ...patch } : prev))
      setPermNote(percent === 0 ? 'Permanent discount removed.' : `Now ${percent}% off every order.`)
    } finally {
      setPermLoading(false)
    }
  }

  const refetchPaymentFailures = async () => {
    try {
      const failRes = await fetch('/api/admin/payment-failures', { cache: 'no-store' })
      if (failRes.ok) {
        const failData = await failRes.json()
        const unresolved = (failData.failures || []).filter((f: any) => !f.resolved).length
        setTopAlertsCount(unresolved)
        setPaymentFailures(failData.failures || [])
        setPaymentFailuresLoaded(true)
      }
    } catch {
      // Non-critical — the bell/tab badge just won't update this time.
    }
  }

  const handlePaymentFailureUpdate = async (
    id: string,
    patch: { retry_ok?: boolean; resolved?: boolean }
  ) => {
    setPaymentFailureUpdating(id)
    try {
      const res = await fetch('/api/admin/payment-failures', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...patch }),
      })
      if (res.ok) {
        setPaymentFailures((prev) => {
          const next = prev.map((f) => (f.id === id ? { ...f, ...patch } : f))
          setTopAlertsCount(next.filter((f: any) => !f.resolved).length)
          return next
        })
      }
    } finally {
      setPaymentFailureUpdating(null)
    }
  }

  const handleChargeFailureNow = async (id: string) => {
    if (!confirm('Charge this card right now for the failed amount?')) return
    setPaymentFailureCharging(id)
    try {
      const res = await fetch('/api/admin/payment-failures/charge-now', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      })
      const data = await res.json().catch(() => ({}))
      if (data.outcome === 'succeeded') {
        setPaymentFailureMessage((prev) => ({ ...prev, [id]: 'Charged successfully.' }))
      } else if (data.outcome === 'skipped') {
        setPaymentFailureMessage((prev) => ({ ...prev, [id]: `Not charged: ${data.reason}` }))
      } else {
        setPaymentFailureMessage((prev) => ({ ...prev, [id]: `Still declined: ${data.reason || 'unknown error'}` }))
      }
      await refetchPaymentFailures()
    } finally {
      setPaymentFailureCharging(null)
    }
  }

  const handleDeleteFailure = async (id: string) => {
    if (
      !confirm(
        "Delete this? This removes their on-hold order so they can place a fresh order (with a sent link or on the site) without being told they've already ordered. It does NOT charge them."
      )
    )
      return
    setPaymentFailureDeleting(id)
    try {
      const res = await fetch(`/api/admin/payment-failures?id=${id}`, { method: 'DELETE' })
      if (res.ok) {
        setPaymentFailures((prev) => {
          const next = prev.map((f) => (f.id === id ? { ...f, resolved: true } : f))
          setTopAlertsCount(next.filter((f: any) => !f.resolved).length)
          return next
        })
      } else {
        const data = await res.json().catch(() => ({}))
        alert(data.error || 'Delete failed — try again.')
      }
    } finally {
      setPaymentFailureDeleting(null)
    }
  }

  const cancelNextOrder = async () => {
    if (!editDeliveryCustomer) return
    setCancelNextOrderStatus('cancelling')
    setCancelNextOrderResult(null)
    try {
      const res = await fetch('/api/admin/cancel-next-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customerId: editDeliveryCustomer.id }),
      })
      const data = await res.json()
      if (!res.ok) {
        setCancelNextOrderResult(data.error || 'Something went wrong')
        setCancelNextOrderStatus('error')
        return
      }
      const dateLabel = data.weekStartDate
        ? new Date(data.weekStartDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })
        : ''
      setCancelNextOrderResult(`Cancelled their ${data.deliveryDay || 'next'} order${dateLabel ? ` (${dateLabel})` : ''}.`)
      setCancelNextOrderStatus('done')
      loadCustomers()
    } catch {
      setCancelNextOrderResult('Network error — please try again')
      setCancelNextOrderStatus('error')
    }
  }

  const cancelSubscription = async () => {
    if (!editDeliveryCustomer) return
    setCancelSubscriptionStatus('cancelling')
    setCancelSubscriptionResult(null)
    try {
      const res = await fetch('/api/admin/cancel-subscription', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customerId: editDeliveryCustomer.id }),
      })
      const data = await res.json()
      if (!res.ok) {
        setCancelSubscriptionResult(data.error || 'Something went wrong')
        setCancelSubscriptionStatus('error')
        return
      }
      setCancelSubscriptionResult('Subscription cancelled — no further orders will be created until they reactivate.')
      setCancelSubscriptionStatus('done')
      loadCustomers()
    } catch {
      setCancelSubscriptionResult('Network error — please try again')
      setCancelSubscriptionStatus('error')
    }
  }

  const submitDeliveryEdit = async () => {
    if (!editDeliveryCustomer) return
    setEditDeliveryStatus('saving')
    setEditDeliveryError(null)
    try {
      const res = await fetch('/api/admin/edit-customer-delivery', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerId: editDeliveryCustomer.id,
          primaryDay: editDeliveryPrimaryDay,
          deliveriesPerWeek: editDeliveryPerWeek,
          standingPlanSize: editDeliveryStandingSize,
          secondPlanSize: editDeliverySecondSize,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setEditDeliveryError(data.error || 'Something went wrong')
        setEditDeliveryStatus('error')
        return
      }
      setEditDeliveryStatus('done')
      loadCustomers()
    } catch {
      setEditDeliveryError('Network error — please try again')
      setEditDeliveryStatus('error')
    }
  }

  const submitPasswordReset = async () => {
    if (!resetPasswordCustomer) return
    setResetPasswordStatus('saving')
    setResetPasswordError(null)
    try {
      const res = await fetch('/api/admin/reset-customer-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerId: resetPasswordCustomer.id,
          newPassword: newPasswordValue,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setResetPasswordError(data.error || 'Something went wrong')
        setResetPasswordStatus('error')
        return
      }
      setResetPasswordStatus('done')
    } catch {
      setResetPasswordError('Network error — please try again')
      setResetPasswordStatus('error')
    }
  }

  const openOrderDetail = async (orderId: string) => {
    setSelectedOrderId(orderId)
    setOrderDetail(null)
    setOrderDetailLoading(true)
    setOrderActionStatus('idle')
    setOrderActionError(null)
    setItemsEditMode(false)
    setChargeAmountInput('')
    setResendEmailStatus('idle')
    setResendEmailError(null)
    setDpdShipmentStatus('idle')
    setDpdShipmentError(null)
    setDpdLabelStatus('idle')
    setDpdLabelError(null)
    setRedoStatus('idle')
    setRedoError(null)
    setRedoResult(null)
    setRedoWindowId('')
    setRedoItemNames([])
    setMoveWindowId('')
    setMoveStatus('idle')
    setMoveError(null)
    setMoveResult(null)
    fetch('/api/admin/redo-order', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        setRedoWindows(d.windows || [])
        setPastWindows(d.pastWindows || [])
      })
      .catch(() => {
        setRedoWindows([])
        setPastWindows([])
      })
    setDpdLabelHtml(null)
    try {
      const res = await fetch(`/api/admin/order-detail?id=${orderId}`, { cache: 'no-store' })
      if (!res.ok) {
        setOrderDetailLoading(false)
        return
      }
      const data = await res.json()
      setOrderDetail(data)
      setEditingItems(data.order.items || [])
      setEditingDeliveryDay(data.order.delivery_day || '')
      setEditEmailInput(data.order.ship_email || '')
    } catch {
      // leave orderDetail null — the modal shows a loading/error state
    } finally {
      setOrderDetailLoading(false)
    }
  }

  const closeOrderDetail = () => {
    setAddrEdit(null)
    setSelectedOrderId(null)
    setOrderDetail(null)
  }

  const createRedoOrder = async () => {
    if (!selectedOrderId || !redoWindowId) return
    setRedoStatus('saving')
    setRedoError(null)
    try {
      const res = await fetch('/api/admin/redo-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: selectedOrderId,
          targetWindowId: redoWindowId,
          itemNames: redoItemNames,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setRedoError(data.error || 'Something went wrong')
        setRedoStatus('idle')
        return
      }
      setRedoStatus('done')
      setRedoResult(
        `Redo created — #PC-${data.orderNumber} for ${data.window.day} (w/c ${new Date(data.window.weekStart).toLocaleDateString('en-GB')}). £0, on the cook sheet and label run for that date.`
      )
      loadOrders()
    } catch {
      setRedoError('Network error — please try again')
      setRedoStatus('idle')
    }
  }

  const resendOrderEmail = async () => {
    if (!selectedOrderId) return
    setResendEmailStatus('sending')
    setResendEmailError(null)
    try {
      const res = await fetch('/api/admin/send-order-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: selectedOrderId, emailType: resendEmailType }),
      })
      const data = await res.json()
      if (!res.ok) {
        setResendEmailError(data.error || 'Something went wrong')
        setResendEmailStatus('error')
        return
      }
      setResendEmailStatus('done')
    } catch {
      setResendEmailError('Network error — please try again')
      setResendEmailStatus('error')
    }
  }

  const createDpdShipmentAction = async () => {
    if (!selectedOrderId) return
    setDpdShipmentStatus('creating')
    setDpdShipmentError(null)
    try {
      const res = await fetch('/api/admin/create-dpd-shipment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: selectedOrderId }),
      })
      const data = await res.json()
      if (!res.ok) {
        setDpdShipmentError(data.error || 'Something went wrong')
        setDpdShipmentStatus('error')
        return
      }
      setDpdShipmentStatus('idle')
      openOrderDetail(selectedOrderId) // refresh to show the new shipment info
    } catch {
      setDpdShipmentError('Network error — please try again')
      setDpdShipmentStatus('error')
    }
  }

  const getDpdLabelAction = async () => {
    if (!selectedOrderId) return
    setDpdLabelStatus('loading')
    setDpdLabelError(null)
    setDpdLabelHtml(null)
    try {
      const res = await fetch(`/api/admin/get-dpd-label?orderId=${selectedOrderId}`, {
        cache: 'no-store',
      })
      const data = await res.json()
      if (!res.ok) {
        setDpdLabelError(data.error || 'Something went wrong')
        setDpdLabelStatus('error')
        return
      }
      setDpdLabelHtml(data.labels?.[0] || null)
      setDpdLabelStatus('idle')
    } catch {
      setDpdLabelError('Network error — please try again')
      setDpdLabelStatus('error')
    }
  }

  const deleteOrder = async (orderId: string) => {
    setOrderActionStatus('saving')
    try {
      const res = await fetch(`/api/admin/order-detail?id=${orderId}`, { method: 'DELETE' })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        setOrderActionError(data.error || 'Could not delete this order')
        setOrderActionStatus('error')
        return
      }
      closeOrderDetail()
      loadOrders()
    } catch {
      setOrderActionError('Network error — please try again')
      setOrderActionStatus('error')
    }
  }

  const orderDetailAction = async (action: string, payload?: any) => {
    if (!selectedOrderId) return false
    setOrderActionStatus('saving')
    setOrderActionError(null)
    try {
      const res = await fetch('/api/admin/order-detail', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: selectedOrderId, action, payload }),
      })
      const data = await res.json()
      if (!res.ok) {
        setOrderActionError(data.error || 'Something went wrong')
        setOrderActionStatus('error')
        return false
      }
      setOrderActionStatus('idle')
      // Refresh both the detail view and the underlying orders list so
      // everything stays consistent after any change.
      await openOrderDetail(selectedOrderId)
      loadOrders()
      return true
    } catch {
      setOrderActionError('Network error — please try again')
      setOrderActionStatus('error')
      return false
    }
  }

  // Cash-pay orders: toggled straight from the table row, no modal needed.
  // Optimistic update so ticking a row feels instant; refreshes the real
  // list underneath so the running total is always the source of truth.
  const [cashActionId, setCashActionId] = useState<string | null>(null)

  const setOrderCashFields = (id: string, fields: Partial<Pick<Order, 'cash_order' | 'cash_collected'>>) => {
    setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, ...fields } : o)))
    setOlderOrders((prev) => prev.map((o) => (o.id === id ? { ...o, ...fields } : o)))
  }

  const toggleCashOrder = async (o: Order) => {
    const next = !o.cash_order
    setCashActionId(o.id)
    setOrderCashFields(o.id, { cash_order: next, cash_collected: next ? o.cash_collected : false })
    try {
      await fetch('/api/admin/order-detail', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: o.id, action: 'set_cash_order', payload: { value: next } }),
      })
      loadOrders()
    } catch {
      setOrderCashFields(o.id, { cash_order: o.cash_order, cash_collected: o.cash_collected })
    }
    setCashActionId(null)
  }

  const toggleCashCollected = async (o: Order) => {
    const next = !o.cash_collected
    setCashActionId(o.id)
    setOrderCashFields(o.id, { cash_collected: next })
    try {
      await fetch('/api/admin/order-detail', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: o.id, action: 'set_cash_collected', payload: { value: next } }),
      })
      loadOrders()
    } catch {
      setOrderCashFields(o.id, { cash_collected: o.cash_collected })
    }
    setCashActionId(null)
  }

  const moveOrderToWindow = async () => {
    if (!selectedOrderId || !moveWindowId) return
    const target = [...redoWindows, ...pastWindows].find((w) => w.id === moveWindowId)
    setMoveStatus('saving')
    setMoveError(null)
    try {
      const res = await fetch('/api/admin/order-detail', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: selectedOrderId, action: 'move_window', payload: { windowId: moveWindowId } }),
      })
      const data = await res.json()
      if (!res.ok) {
        setMoveError(data.error || 'Could not move this order')
        setMoveStatus('idle')
        return
      }
      const label = target
        ? `${target.delivery_day} ${new Date(target.week_start_date).toLocaleDateString('en-GB')}`
        : 'the new date'
      setMoveStatus('idle')
      // openOrderDetail resets this section's fields (including this result) —
      // it's re-set below, AFTER the refresh, so the confirmation survives.
      await openOrderDetail(selectedOrderId)
      setMoveResult(`✅ Moved to ${label}.`)
      loadOrders()
    } catch {
      setMoveError('Network error — please try again')
      setMoveStatus('idle')
    }
  }

  const saveEditedItems = () => {
    const totalAmount = editingItems.reduce((sum, i) => sum + i.price * i.qty, 0)
    orderDetailAction('update_items', { items: editingItems, totalAmount })
    setItemsEditMode(false)
  }

  const printKitchenSheet = () => {
    if (!opsHub?.kitchen) return
    const w = window.open('', '_blank')
    if (!w) return
    const rows = opsHub.kitchen.dishesToCook
      .map((d: any) => `<tr><td style="padding:10px 0;border-bottom:1px solid #ddd;font-size:16px;">${d.name}</td><td style="padding:10px 0;border-bottom:1px solid #ddd;font-size:20px;font-weight:800;text-align:right;">×${d.qty}</td></tr>`)
      .join('')
    const ingredientRows = opsHub.kitchen.ingredientsRequired
      .map((i: any) => `<tr><td style="padding:8px 0;border-bottom:1px solid #eee;">${i.name}</td><td style="padding:8px 0;border-bottom:1px solid #eee;text-align:right;">${i.kg}kg</td></tr>`)
      .join('')
    w.document.write(`<html><head><style>@media print{@page{margin:10mm;}#pc-back-to-hub{display:none !important;}}body{font-family:Arial,sans-serif;padding:20px;}</style></head><body>
      <div id="pc-back-to-hub" style="position:sticky;top:0;z-index:999;background:#1a2e1a;padding:10px 16px;margin:-20px -20px 20px;display:flex;align-items:center;gap:10px;">
        <button onclick="window.location.href='/admin'" style="background:#c9a84c;color:#1a2e1a;border:none;border-radius:6px;padding:8px 16px;font-weight:700;font-size:13px;cursor:pointer;">&larr; Back to Hub</button>
        <span style="color:#f5f0e8;font-size:12px;">Use this if your browser has no back button (e.g. added to your Home Screen).</span>
      </div>
      <h1>Kitchen Sheet — ${opsHub.nextWindow?.dayName} (w/c ${opsHub.nextWindow ? new Date(opsHub.nextWindow.date).toLocaleDateString('en-GB') : ''})</h1>
      <h2>Meals to cook</h2>
      <table style="width:100%;border-collapse:collapse;">${rows}</table>
      <h2 style="margin-top:24px;">Ingredients required (approximate)</h2>
      <table style="width:100%;border-collapse:collapse;">${ingredientRows}</table>
    </body></html>`)
    w.document.close()
    w.print()
  }

  // Loads Leaflet from a CDN (same approach as the ops hub) so we get a
  // real OpenStreetMap-backed map with actual roads/coastline, without
  // adding a new npm dependency to the build.
  useEffect(() => {
    if (tab === 'customers' && showEmailMarketing && emailWindowOptions.length === 0) {
      loadEmailWindowOptions()
    }
  }, [tab, showEmailMarketing])

  useEffect(() => {
    if (tab !== 'delivery') return
    if (loading || mapPoints.length === 0) return
    if (!leafletMapRef.current) return

    const HQ_LAT = 53.025
    const HQ_LNG = -2.175

    function renderLeafletMap() {
      const L = (window as any).L
      if (!L || !leafletMapRef.current) return

      if (leafletInstanceRef.current) {
        leafletInstanceRef.current.remove()
        leafletInstanceRef.current = null
      }

      const map = L.map(leafletMapRef.current).setView([HQ_LAT, HQ_LNG], 9)
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 18,
      }).addTo(map)
      leafletInstanceRef.current = map

      const hqIcon = L.divIcon({
        html: '<div style="background:#2d3510;color:#faf8f4;border-radius:50%;width:22px;height:22px;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:10px;border:2px solid #c9a84c;">HQ</div>',
        className: '',
        iconSize: [22, 22],
        iconAnchor: [11, 11],
      })
      L.marker([HQ_LAT, HQ_LNG], { icon: hqIcon }).addTo(map).bindPopup('<b>prepcuisines HQ</b><br>102A Sun Street')

      const maxCount = Math.max(1, ...mapPoints.map((p) => p.count))
      const bounds: [number, number][] = [[HQ_LAT, HQ_LNG]]

      mapPoints.forEach((p) => {
        const size = 20 + (p.count / maxCount) * 16
        const icon = L.divIcon({
          html: `<div style="background:#c9a84c;color:#2d3510;border-radius:50%;width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:11px;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.35);">${p.count}</div>`,
          className: '',
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
        })
        L.marker([p.lat, p.lon], { icon })
          .addTo(map)
          .bindPopup(`<b>${p.postcode}</b><br>${p.count} order${p.count !== 1 ? 's' : ''}`)
        bounds.push([p.lat, p.lon])
      })

      if (bounds.length > 1) {
        map.fitBounds(bounds, { padding: [40, 40] })
      }
      setTimeout(() => map.invalidateSize(), 100)
    }

    if ((window as any).L) {
      renderLeafletMap()
      return
    }

    const existingLink = document.querySelector('link[data-leaflet]')
    if (!existingLink) {
      const link = document.createElement('link')
      link.rel = 'stylesheet'
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'
      link.setAttribute('data-leaflet', 'true')
      document.head.appendChild(link)
    }

    const existingScript = document.querySelector('script[data-leaflet]')
    if (existingScript) {
      existingScript.addEventListener('load', renderLeafletMap)
      return
    }

    const script = document.createElement('script')
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'
    script.setAttribute('data-leaflet', 'true')
    script.onload = renderLeafletMap
    document.body.appendChild(script)

    return () => {
      if (leafletInstanceRef.current) {
        leafletInstanceRef.current.remove()
        leafletInstanceRef.current = null
      }
    }
  }, [tab, loading, mapPoints])

  useEffect(() => {
    if (!authenticated) return
    if (tab === 'customers' && customers.length === 0) loadCustomers()
    if (tab === 'customers' && !marketingLeadsLoaded) loadMarketingLeads()
    if (tab === 'orders' && orders.length === 0) loadOrders()
    else if (tab === 'orders' && olderOrdersStatus === 'idle') loadOlderOrders(orders.length, orders.length >= 500)
    if (tab === 'orders' && recurringOrdersList.length === 0) loadRecurringOrders()
    if (tab === 'menu' && !menuLoaded) loadMenu()
    if (tab === 'delivery' && !mapLoaded) loadMapPoints()
    // Delivery needs the orders list for its label counts even when Orders
    // hasn't been visited yet (otherwise every count reads "0 of 0").
    if (tab === 'delivery' && orders.length === 0) loadOrders()
    if (tab === 'insights' && !insightsOverviewLoaded) loadInsightsOverview(insightsPeriod)
    if (tab === 'insights' && customers.length === 0) loadCustomers()
    if (tab === 'insights' && analyticsView === 'product' && !topDishesLoaded)
      loadTopDishes(topDishesPeriod)
    if (tab === 'insights' && analyticsView === 'product' && !dishPairsLoaded) loadDishPairs()
    if (tab === 'insights' && analyticsView === 'product' && !productDashboardLoaded)
      loadProductDashboard()
    if (tab === 'ops-hub' && !opsHubLoaded) loadOpsHub()
  }, [tab, analyticsView, authenticated])

  const [refreshing, setRefreshing] = useState(false)

  // Topbar refresh — re-fetches the data behind the current tab so a full
  // page reload is never needed. Always fetches fresh, ignoring the
  // "already loaded" guards the tab-switch effect uses.
  const refreshCurrentTab = async () => {
    if (refreshing) return
    setRefreshing(true)
    try {
      const jobs: Promise<unknown>[] = []
      if (tab === 'customers') jobs.push(loadCustomers(), loadMarketingLeads())
      else if (tab === 'orders' || tab === 'cook-sheet')
        jobs.push(loadOrders(), loadRecurringOrders())
      else if (tab === 'menu') jobs.push(loadMenu())
      else if (tab === 'delivery')
        jobs.push(loadOrders(), loadMapPoints(mapDateFilter || undefined))
      else if (tab === 'insights') {
        if (analyticsView === 'product')
          jobs.push(loadTopDishes(topDishesPeriod), loadDishPairs(), loadProductDashboard())
        else
          jobs.push(
            insightsPeriod === 'custom'
              ? loadInsightsOverview('custom', insightsCustomFrom, insightsCustomTo)
              : loadInsightsOverview(insightsPeriod),
            loadCustomers()
          )
      }
      else if (tab === 'ops-hub') jobs.push(loadOpsHub())
      else {
        const r = homeRangeDates()
        jobs.push(loadOverview(r.from, r.to), loadOrders(), loadCustomers())
      }
      await Promise.all(jobs)
    } finally {
      setRefreshing(false)
    }
  }

  const statusBreakdown = useMemo(() => {
    const active = customers.filter((c) => (c.effectiveStatus ?? c.subscription_status) === 'active').length
    const cancelled = customers.filter((c) => (c.effectiveStatus ?? c.subscription_status) === 'cancelled').length
    const payg = customers.filter((c) => {
      const s = c.effectiveStatus ?? c.subscription_status
      return !s || s === 'none' || s === 'incomplete'
    }).length
    return { active, cancelled, payg, total: customers.length }
  }, [customers])

  // People who have only given their email (website popup or the old Shopify
  // list). Anyone who has since made an account is left out, so they count once.
  const emailSignups = useMemo(() => {
    const accounts = new Set(customers.map((c) => (c.email || '').trim().toLowerCase()))
    return marketingLeads.filter((l) => !accounts.has((l.email || '').trim().toLowerCase()))
  }, [customers, marketingLeads])

  const filteredSignups = useMemo(() => {
    if (!['all', 'email_signups', 'email_subscribed'].includes(segment)) return []
    const q = customerSearch.toLowerCase()
    return emailSignups.filter((l) => {
      if (q && !`${l.full_name || ''} ${l.email || ''}`.toLowerCase().includes(q)) return false
      if (customerDateField === 'delivery_day') return !customerSingleDate
      if (!customerDateFrom && !customerDateTo) return true
      // They've never ordered, so a last-order date can't match.
      if (customerDateField === 'last_order' || !l.created_at) return false
      const d = l.created_at.slice(0, 10)
      return (!customerDateFrom || d >= customerDateFrom) && (!customerDateTo || d <= customerDateTo)
    })
  }, [emailSignups, segment, customerSearch, customerDateField, customerDateFrom, customerDateTo, customerSingleDate])

  const filteredCustomers = useMemo(
    () =>
      customers.filter((c) => {
        const status = c.effectiveStatus ?? c.subscription_status
        const matchesSegment = (() => {
          switch (segment) {
            case 'active':
            case 'subscribed':
              return status === 'active'
            case 'email_signups':
              return false
            case 'cancelled':
              return status === 'cancelled'
            case 'payg':
              return !status || status === 'none' || status === 'incomplete'
            case 'skipped_week':
              return !!c.skip_next_order && status === 'active'
            case 'lapsed_30':
              return c.lapsedTier === '30'
            case 'lapsed_60':
              return c.lapsedTier === '60'
            case 'lapsed_90':
              return c.lapsedTier === '90+'
            case 'loyal':
              return c.isLoyal
            case 'new_this_week':
              return c.isNewThisWeek
            case 'win_back':
              return c.isWinBackCandidate
            case 'email_subscribed':
              return c.marketing_consent === true
            default:
              return true
          }
        })()

        const matchesSearch =
          !customerSearch ||
          (c.full_name || '').toLowerCase().includes(customerSearch.toLowerCase()) ||
          (c.email || '').toLowerCase().includes(customerSearch.toLowerCase()) ||
          (c.postcode || '').toLowerCase().includes(customerSearch.toLowerCase())

        const matchesDate = (() => {
          if (customerDateField === 'delivery_day') {
            if (!customerSingleDate) return true
            const weekday = new Date(`${customerSingleDate}T00:00:00`).toLocaleDateString('en-GB', {
              weekday: 'long',
            })
            return c.standing_delivery_day === weekday || c.second_delivery_day === weekday
          }

          const dateStr =
            customerDateField === 'last_order'
              ? c.lastOrderAt
                ? c.lastOrderAt.slice(0, 10)
                : null
              : c.created_at
              ? c.created_at.slice(0, 10)
              : null

          const matchesFrom = !customerDateFrom || (dateStr && dateStr >= customerDateFrom)
          const matchesTo = !customerDateTo || (dateStr && dateStr <= customerDateTo)
          return matchesFrom && matchesTo
        })()

        return matchesSegment && matchesSearch && matchesDate
      }).sort((a, b) => {
        if (segment !== 'cancelled') return 0
        const aTime = a.subscription_cancelled_at ? new Date(a.subscription_cancelled_at).getTime() : 0
        const bTime = b.subscription_cancelled_at ? new Date(b.subscription_cancelled_at).getTime() : 0
        return bTime - aTime
      }),
    [
      customers,
      segment,
      customerSearch,
      customerDateField,
      customerDateFrom,
      customerDateTo,
      customerSingleDate,
    ]
  )

  // Accounts and email sign-ups in one list. Newest first, except where a
  // segment (cancelled) has already put the accounts in its own order.
  const customerRows = useMemo(() => {
    const rows: { customer?: Customer; signup?: (typeof emailSignups)[number]; at: string }[] = [
      ...filteredCustomers.map((customer) => ({ customer, at: customer.created_at || '' })),
      ...filteredSignups.map((signup) => ({ signup, at: signup.created_at || '' })),
    ]
    return filteredSignups.length ? rows.sort((a, b) => b.at.localeCompare(a.at)) : rows
  }, [filteredCustomers, filteredSignups])
  const [customerRowsShown, setCustomerRowsShown] = useState(200)
  useEffect(() => setCustomerRowsShown(200), [segment, customerSearch])

  const emailLists = useMemo(() => {
    // Only customers who explicitly ticked "Keep me updated" at signup —
    // this is a real consent record, not just anyone with an email
    // address, so these lists stay safe to actually email or sync to
    // Klaviyo later.
    const consented = customers.filter((c) => c.marketing_consent === true)

    // Marketing leads (e.g. imported from Shopify) aren't real ordering
    // customers, so they don't have the full Customer shape — only email
    // matters for this card, so they're merged in as minimal stand-ins.
    const leadsAsEntries = marketingLeads.map((l) => ({ email: l.email }) as Customer)
    const popupLeadsAsEntries = marketingLeads
      .filter((l) => l.source === 'welcome_popup')
      .map((l) => ({ email: l.email }) as Customer)

    const topSpenders = consented
      .slice()
      .sort((a, b) => b.totalSpend - a.totalSpend)
      .slice(0, 10)

    return [
      {
        key: 'all_subscribed',
        label: 'All marketing opt-ins',
        customers: [...consented, ...leadsAsEntries],
      },
      {
        key: 'shopify_leads',
        label: 'All leads',
        customers: leadsAsEntries,
      },
      {
        key: 'popup_leads',
        label: 'Website popup leads',
        customers: popupLeadsAsEntries,
      },
      {
        key: 'lapsed_30',
        label: 'Lapsed 30+ days',
        customers: consented.filter((c) => c.lapsedTier === '30'),
      },
      {
        key: 'lapsed_60',
        label: 'Lapsed 60+ days',
        customers: consented.filter((c) => c.lapsedTier === '60'),
      },
      {
        key: 'lapsed_90',
        label: 'Lapsed 90+ days',
        customers: consented.filter((c) => c.lapsedTier === '90+'),
      },
      {
        key: 'new_this_week',
        label: 'New this week',
        customers: consented.filter((c) => c.isNewThisWeek),
      },
      {
        key: 'win_back',
        label: 'Win-back candidates',
        customers: consented.filter((c) => c.isWinBackCandidate),
      },
      // Cancelled customers only, split by where they are with the one-off
      // 40% win-back offer. "40% waiting" = flag still on (applies at their
      // next order). "Used it" = offered before, flag now off. "Never offered"
      // should be empty once every cancelled account has been flagged.
      {
        key: 'winback_waiting',
        label: 'Cancelled — 40% waiting',
        customers: consented.filter((c) => c.subscription_status === 'cancelled' && c.winback_discount_pending),
      },
      {
        key: 'winback_used',
        label: 'Cancelled — used their offer',
        customers: consented.filter(
          (c) =>
            c.subscription_status === 'cancelled' &&
            !c.winback_discount_pending &&
            (!!c.winback_last_sent_at || !!c.retention_discount_last_claimed_at || (c.bonus_discount_orders_remaining || 0) > 0)
        ),
      },
      {
        key: 'winback_never',
        label: 'Cancelled — never offered',
        customers: consented.filter(
          (c) =>
            c.subscription_status === 'cancelled' &&
            !c.winback_discount_pending &&
            !c.winback_last_sent_at &&
            !c.retention_discount_last_claimed_at &&
            !(c.bonus_discount_orders_remaining || 0)
        ),
      },
      {
        key: 'top_spenders',
        label: 'Top 10 spenders',
        customers: topSpenders,
      },
    ]
  }, [customers, marketingLeads])

  const copyEmailList = (key: string, emails: string[]) => {
    const text = emails.join(', ')
    navigator.clipboard.writeText(text).then(() => {
      setCopiedListKey(key)
      setTimeout(() => setCopiedListKey((k) => (k === key ? null : k)), 2500)
    })
  }

  const loadEmailWindowOptions = async () => {
    try {
      const res = await fetch('/api/admin/emails-by-window', { cache: 'no-store' })
      if (!res.ok) return
      const data = await res.json()
      setEmailWindowOptions(data.windows || [])
    } catch {
      // leave options empty — the picker just shows nothing to select
    }
  }

  const copyEmailsForWindow = async (windowId: string) => {
    if (!windowId) return
    setEmailWindowCopyStatus('loading')
    try {
      const res = await fetch(`/api/admin/emails-by-window?windowId=${windowId}`, {
        cache: 'no-store',
      })
      const data = await res.json()
      if (!res.ok) {
        setEmailWindowCopyStatus('idle')
        return
      }
      const text = (data.emails || []).join(', ')
      await navigator.clipboard.writeText(text)
      setEmailWindowCopyCount(data.emails?.length || 0)
      setEmailWindowCopyStatus('copied')
      setTimeout(() => setEmailWindowCopyStatus((s) => (s === 'copied' ? 'idle' : s)), 2500)
    } catch {
      setEmailWindowCopyStatus('idle')
    }
  }

  const sendTestNeoEmail = async () => {
    if (!testEmailAddress) return
    setTestEmailStatus('sending')
    setTestEmailError(null)
    try {
      const res = await fetch('/api/admin/test-neo-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: testEmailAddress }),
      })
      const data = await res.json()
      if (!res.ok) {
        setTestEmailError(data.error || 'Send failed')
        setTestEmailStatus('error')
        return
      }
      setTestEmailStatus('done')
    } catch {
      setTestEmailError('Network error — please try again')
      setTestEmailStatus('error')
    }
  }

  const testDpdConnectionAction = async () => {
    setDpdTestStatus('testing')
    setDpdTestResult(null)
    try {
      const res = await fetch(`/api/admin/test-dpd?env=live`, { cache: 'no-store' })
      const data = await res.json()
      setDpdTestResult({
        connected: !!data.connected,
        message: data.message || 'Unknown result',
        keyPreview: data.keyPreview,
      })
      setDpdTestStatus('done')
    } catch {
      setDpdTestResult({ connected: false, message: 'Network error — please try again' })
      setDpdTestStatus('done')
    }
  }

  const lookupDpdServicesAction = async () => {
    setDpdLookupStatus('loading')
    setDpdLookupError(null)
    setDpdLookupServices([])
    try {
      const res = await fetch('/api/admin/dpd-outbound-services', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deliveryPostcode: dpdLookupPostcode,
          deliveryTown: dpdLookupTown,
          env: 'live',
        }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) {
        setDpdLookupError(data.error || 'Something went wrong')
        setDpdLookupStatus('error')
        return
      }
      setDpdLookupServices(data.services || [])
      setDpdLookupStatus('done')
    } catch {
      setDpdLookupError('Network error — please try again')
      setDpdLookupStatus('error')
    }
  }

  const runKlaviyoSync = async () => {
    setKlaviyoSyncStatus('syncing')
    setKlaviyoSyncError(null)
    try {
      const res = await fetch('/api/admin/klaviyo-sync-all', { method: 'POST' })
      const data = await res.json()
      if (!res.ok) {
        setKlaviyoSyncError(data.error || 'Sync failed')
        setKlaviyoSyncStatus('error')
        return
      }
      setKlaviyoSyncResult(data)
      setKlaviyoSyncStatus('done')
    } catch {
      setKlaviyoSyncError('Network error — please try again')
      setKlaviyoSyncStatus('error')
    }
  }

  const handleShopifyCsvImport = (file: File) => {
    setImportStatus('parsing')
    setImportError(null)
    setImportSummary(null)

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        const rows = (results.data as any[]).map((r) => ({
          email: (r['Email'] || '').trim(),
          firstName: (r['First Name'] || '').trim(),
          lastName: (r['Last Name'] || '').trim(),
          phone: (r['Phone'] || r['Default Address Phone'] || '').replace(/^'/, '').trim(),
          acceptsEmailMarketing:
            (r['Accepts Email Marketing'] || '').trim().toLowerCase() === 'yes',
        }))

        setImportStatus('importing')
        const batchSize = 300
        const aggregate = {
          totalRowsReceived: 0,
          consentedRows: 0,
          updatedExistingCustomers: 0,
          createdLeads: 0,
          skippedExplicitChoice: 0,
        }
        setImportProgress({ done: 0, total: rows.length })

        try {
          for (let i = 0; i < rows.length; i += batchSize) {
            const batch = rows.slice(i, i + batchSize)
            const res = await fetch('/api/admin/import-marketing-leads', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ rows: batch }),
            })
            if (!res.ok) {
              const data = await res.json().catch(() => ({}))
              setImportError(data.error || 'Import failed partway through')
              setImportStatus('error')
              return
            }
            const data = await res.json()
            aggregate.totalRowsReceived += data.totalRowsReceived || 0
            aggregate.consentedRows += data.consentedRows || 0
            aggregate.updatedExistingCustomers += data.updatedExistingCustomers || 0
            aggregate.createdLeads += data.createdLeads || 0
            aggregate.skippedExplicitChoice += data.skippedExplicitChoice || 0
            setImportProgress({ done: Math.min(i + batchSize, rows.length), total: rows.length })
          }
          setImportSummary(aggregate)
          setImportStatus('done')
          loadCustomers()
          loadMarketingLeads()
        } catch {
          setImportError('Network error partway through the import')
          setImportStatus('error')
        }
      },
      error: () => {
        setImportError('Could not read that file — make sure it\'s a CSV export from Shopify')
        setImportStatus('error')
      },
    })
  }

  const repeatPurchaseStats = useMemo(() => {
    // Base is customers who've ordered at least once — repeat rate measures
    // how many of those come back, not how many of ALL signups do.
    const withAtLeastOne = customers.filter((c) => c.orderCount >= 1)
    const base = withAtLeastOne.length || 1

    const pctAtLeast = (n: number) =>
      Math.round((withAtLeastOne.filter((c) => c.orderCount >= n).length / base) * 100)

    const gaps = customers
      .map((c) => c.avgDaysBetweenOrders)
      .filter((g): g is number => g !== null && g !== undefined)

    const avgReorderDays =
      gaps.length > 0 ? Math.round(gaps.reduce((sum, g) => sum + g, 0) / gaps.length) : null

    return {
      customersWithOrders: withAtLeastOne.length,
      second: pctAtLeast(2),
      third: pctAtLeast(3),
      fourth: pctAtLeast(4),
      avgReorderDays,
    }
  }, [customers])

  // Every order on the Orders page; only the latest 500 anywhere else.
  const pageOrders = useMemo(() => {
    if (tab !== 'orders' || !olderOrders.length) return orders
    const latest = new Set(orders.map((o) => o.id))
    return [...orders, ...olderOrders.filter((o) => !latest.has(o.id))]
  }, [tab, orders, olderOrders])

  const skippedCount = useMemo(() => pageOrders.filter((o) => o.status === 'skipped').length, [pageOrders])

  const filteredOrders = useMemo(
    () =>
      pageOrders
        .filter((o) => {
          // on_hold/reserved are internal bookkeeping from the
          // reserve-before-charge concurrency fix (a failed/no-card/still-
          // pending charge attempt, or a slot claimed but not yet resolved)
          // - never a real order, skip, or cancellation, and never meant to
          // be visible here. Left in, they were quietly inflating every
          // downstream count that reads from this list (shipping labels,
          // packing slips, cook sheet, nationwide/Stoke tallies).
          if (o.status === 'on_hold' || o.status === 'reserved') return false
          return ordersView === 'skipped' ? o.status === 'skipped' : o.status !== 'skipped'
        })
        .filter((o) => {
          if (!orderSearch) return true
          const q = orderSearch.toLowerCase()
          return (
            o.customer_name.toLowerCase().includes(q) ||
            (o.customer_email || '').toLowerCase().includes(q) ||
            (o.ship_postcode || '').toLowerCase().includes(q) ||
            (o.order_number != null &&
              (`pc-${o.order_number}`.includes(q) || String(o.order_number).includes(q.replace(/^#?pc-?/, '')))) ||
            (statusLabels[o.status] || o.status).toLowerCase().includes(q)
          )
        }),
    [pageOrders, orderSearch, ordersView]
  )

  // Manual/bulk orders store richer day labels like "Sunday — 09/08/2026";
  // normalise to the bare day name so they group into the same tally,
  // cook sheet, and print-labels window as regular orders.
  const dayNameOf = (d: string | null | undefined) => {
    const raw = (d || 'Unknown').split('—')[0].split('-')[0].trim().split(' ')[0] || 'Unknown'
    return raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase()
  }


  const orderTally = useMemo(() => {
    const groups = new Map<
      string,
      { key: string; day: string; week: string | null; weekRaw: string | null; count: number; total: number }
    >()
    for (const o of filteredOrders) {
      if (o.cancelled || o.status === 'skipped') continue
      const weekRaw = o.menu_windows?.week_start_date || null
      const week = weekRaw ? new Date(weekRaw).toLocaleDateString('en-GB') : null
      const day = dayNameOf(o.delivery_day)
      const key = `${week}__${day}`
      const existing = groups.get(key)
      if (existing) {
        existing.count += 1
        existing.total += o.total_amount || 0
      } else {
        groups.set(key, { key, day, week, weekRaw, count: 1, total: o.total_amount || 0 })
      }
    }
    // weekRaw is an ISO date, so it sorts correctly chronologically — the
    // previous display-string sort ('02/09/2026' vs '09/08/2026') compared
    // DD first and put September before August.
    return Array.from(groups.values()).sort((a, b) => (a.weekRaw || '').localeCompare(b.weekRaw || ''))
  }, [filteredOrders])

  // Kitchen only needs the window either side of today's prep, not the
  // full history — find the split between past and upcoming, then keep
  // one before it, the current one, and the next two upcoming (so the
  // Wednesday coming is visible while Sunday is the current window).
  const visibleOrderTally = useMemo(() => {
    const todayIso = new Date().toISOString().slice(0, 10)
    let currentIdx = -1
    for (let i = orderTally.length - 1; i >= 0; i--) {
      const entryDate = (orderTally[i].weekRaw || '').slice(0, 10)
      if (entryDate && entryDate <= todayIso) {
        currentIdx = i
        break
      }
    }
    if (currentIdx === -1) return orderTally.slice(0, 4)
    return orderTally.slice(Math.max(0, currentIdx - 1), currentIdx + 3)
  }, [orderTally])

  const [expandedTallyKey, setExpandedTallyKey] = useState<string | null>(null)
  const [showCookSheetDatePicker, setShowCookSheetDatePicker] = useState(false)
  const [cookSheetPickedDate, setCookSheetPickedDate] = useState('')

  const cookSheetForKey = useMemo(() => {
    if (!expandedTallyKey) return []
    const dishTotals = new Map<string, { qty: number; stokeQty: number; outQty: number }>()
    for (const o of filteredOrders) {
      if (o.cancelled || o.status === 'skipped') continue
      const week = o.menu_windows?.week_start_date
        ? new Date(o.menu_windows.week_start_date).toLocaleDateString('en-GB')
        : null
      const day = dayNameOf(o.delivery_day)
      const key = `${week}__${day}`
      if (key !== expandedTallyKey) continue
      const stoke = isStokeOrder(o)
      for (const item of o.items || []) {
        if (!item.name || item.name === 'Delivery') continue
        const entry = dishTotals.get(item.name) || { qty: 0, stokeQty: 0, outQty: 0 }
        entry.qty += item.qty || 0
        if (stoke) entry.stokeQty += item.qty || 0
        else entry.outQty += item.qty || 0
        dishTotals.set(item.name, entry)
      }
    }
    return Array.from(dishTotals.entries())
      .map(([name, v]) => ({ name, qty: v.qty, stokeQty: v.stokeQty, outQty: v.outQty }))
      .sort((a, b) => b.qty - a.qty)
  }, [expandedTallyKey, filteredOrders])

  // Box sizing for nationwide deliveries only (Stoke goes out in bags, not
  // boxes) - small holds up to 6 meals, medium 7-10, large 11+. Counts how
  // many of each size are needed for whichever delivery date is selected.
  const boxCountsForKey = useMemo(() => {
    if (!expandedTallyKey) return { small: 0, medium: 0, large: 0 }
    const counts = { small: 0, medium: 0, large: 0 }
    for (const o of filteredOrders) {
      if (o.cancelled || o.status === 'skipped') continue
      const week = o.menu_windows?.week_start_date
        ? new Date(o.menu_windows.week_start_date).toLocaleDateString('en-GB')
        : null
      const day = dayNameOf(o.delivery_day)
      const key = `${week}__${day}`
      if (key !== expandedTallyKey) continue
      if (isStokeOrder(o)) continue
      const itemCount = (o.items || [])
        .filter((item) => item.name && item.name !== 'Delivery')
        .reduce((s, item) => s + (item.qty || 0), 0)
      if (itemCount <= 0) continue
      if (itemCount <= 6) counts.small++
      else if (itemCount <= 8) counts.medium++
      else counts.large++
    }
    return counts
  }, [expandedTallyKey, filteredOrders])

  const cancellationReasonTally = useMemo(() => {
    const tally: Record<string, number> = {}
    for (const c of customers) {
      if ((c.effectiveStatus ?? c.subscription_status) !== 'cancelled') continue
      if (!c.cancellation_reason) continue
      tally[c.cancellation_reason] = (tally[c.cancellation_reason] || 0) + 1
    }
    return Object.entries(tally).sort((a, b) => b[1] - a[1])
  }, [customers])

  const [cookSheetRegion, setCookSheetRegion] = useState<'all' | 'stoke' | 'nationwide'>('all')
  const [showCookSheetList, setShowCookSheetList] = useState(true)

  // The cook sheet the user is actually looking at: 'all' shows totals with
  // the ST/Nat split, a region shows that region's quantities only.
  const cookSheetDisplay = useMemo(() => {
    if (cookSheetRegion === 'all') return cookSheetForKey
    return cookSheetForKey
      .map((d) => ({ ...d, qty: cookSheetRegion === 'stoke' ? d.stokeQty : d.outQty }))
      .filter((d) => d.qty > 0)
      .sort((a, b) => b.qty - a.qty)
  }, [cookSheetForKey, cookSheetRegion])

  const cookSheetRegionLabel =
    cookSheetRegion === 'stoke'
      ? 'Stoke-on-Trent'
      : cookSheetRegion === 'nationwide'
        ? 'Nationwide'
        : null

  const [cookSheetCopied, setCookSheetCopied] = useState(false)

  const cookSheetAsText = () => {
    const tally = orderTally.find((t) => t.key === expandedTallyKey)
    const title = `Cook sheet — ${tally?.day || ''}${tally?.week ? ` (w/c ${tally.week})` : ''}${
      cookSheetRegionLabel ? ` — ${cookSheetRegionLabel} only` : ''
    }`
    const totalItems = cookSheetDisplay.reduce((s, d) => s + d.qty, 0)
    if (cookSheetRegion !== 'all') {
      const lines = cookSheetDisplay.map((d) => `${d.qty}x  ${d.name}`)
      return [title, '', ...lines, '', `Total items: ${totalItems}`].join('\n')
    }
    const totalStoke = cookSheetForKey.reduce((s, d) => s + d.stokeQty, 0)
    const totalOut = cookSheetForKey.reduce((s, d) => s + d.outQty, 0)
    const lines = cookSheetDisplay.map(
      (d) => `${d.qty}x  ${d.name}  (Stoke ${d.stokeQty} / Nationwide ${d.outQty})`
    )
    return [
      title,
      '',
      ...lines,
      '',
      `Total items: ${totalItems} (Stoke ${totalStoke} / Nationwide ${totalOut})`,
    ].join('\n')
  }

  const copyCookSheet = () => {
    navigator.clipboard.writeText(cookSheetAsText()).then(() => {
      setCookSheetCopied(true)
      setTimeout(() => setCookSheetCopied(false), 2000)
    })
  }

  const downloadCookSheet = () => {
    const tally = orderTally.find((t) => t.key === expandedTallyKey)
    const blob = new Blob([cookSheetAsText()], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `cook-sheet-${(tally?.day || 'day').toLowerCase()}-${(tally?.week || '').replace(/\//g, '-')}${cookSheetRegion !== 'all' ? `-${cookSheetRegion}` : ''}.txt`
    a.click()
    URL.revokeObjectURL(url)
  }

  const [locationFilter, setLocationFilter] = useState<'all' | 'st' | 'outside'>('all')
  const [showAreaMap, setShowAreaMap] = useState(false)

  const locationBreakdown = useMemo(() => {
    const areas = new Map<string, number>()
    for (const o of filteredOrders) {
      const match = (o.ship_postcode || '').trim().toUpperCase().match(/^[A-Z]+/)
      const area = match ? match[0] : 'Unknown'
      areas.set(area, (areas.get(area) || 0) + 1)
    }
    const maxCount = Math.max(1, ...Array.from(areas.values()))
    return Array.from(areas.entries())
      .map(([area, count]) => ({ area, count, pct: Math.round((count / maxCount) * 100) }))
      .sort((a, b) => b.count - a.count)
  }, [filteredOrders])

  const generatePackingSlipHtml = (o: Order) => {
    const name = o.ship_full_name || o.customer_name || 'Customer'
    const address = [o.ship_house_number, o.ship_street, o.ship_postcode].filter(Boolean).join(', ')
    const itemRows = (o.items || [])
      .filter((i) => i.name && i.name !== 'Delivery')
      .map(
        (i) =>
          `<tr><td style="padding:10px 0;font-size:18px;border-bottom:1px solid #ddd;">${i.name}</td><td style="padding:10px 0;font-size:20px;font-weight:800;border-bottom:1px solid #ddd;text-align:right;color:#1a2e1a;white-space:nowrap;">x ${i.qty}</td></tr>`
      )
      .join('')
    const totalItems = (o.items || [])
      .filter((i) => i.name && i.name !== 'Delivery')
      .reduce((s, i) => s + (i.qty || 0), 0)
    const noteHtml = o.delivery_instructions
      ? `<div style="margin-top:12px;padding:12px 16px;background:#fff8e1;border-left:4px solid #f39c12;font-size:16px;"><strong>NOTE:</strong> ${o.delivery_instructions}</div>`
      : ''
    return `<div style="font-family:Arial,sans-serif;max-width:580px;margin:0 auto;padding:28px;page-break-after:always;page-break-inside:avoid;">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:20px;border-bottom:3px solid #1a2e1a;padding-bottom:16px;">
        <div><div style="font-size:26px;font-weight:700;letter-spacing:2px;color:#1a2e1a;">prepcuisines</div>${o.order_number != null ? `<div style="font-size:14px;font-weight:700;color:#555;margin-top:2px;">Order #PC-${o.order_number}</div>` : ''}
        <div style="font-size:14px;color:#888;letter-spacing:2px;text-transform:uppercase;margin-top:2px;">Packing Slip</div></div>
        <div style="text-align:right;"><div style="font-size:32px;font-weight:800;color:#1a2e1a;">${o.delivery_day || ''}</div>
        <div style="font-size:14px;color:#888;margin-top:2px;">${new Date(o.created_at).toLocaleDateString('en-GB')}</div></div>
      </div>
      <div style="margin-bottom:20px;"><div style="font-size:34px;font-weight:800;color:#1a2e1a;line-height:1.1;">${name}</div>
        ${address ? `<div style="font-size:18px;color:#555;margin-top:8px;line-height:1.6;">${address}</div>` : ''}
        ${o.ship_phone ? `<div style="font-size:18px;color:#555;margin-top:6px;">${o.ship_phone}</div>` : ''}
      </div>
      <table style="width:100%;border-collapse:collapse;margin-bottom:16px;"><tbody>${itemRows}</tbody></table>
      <div style="border-top:3px solid #1a2e1a;padding-top:12px;font-size:22px;font-weight:800;">TOTAL ITEMS: ${totalItems}</div>
      ${noteHtml}
    </div>`
  }

  const generateShippingLabelHtml = (o: Order) => {
    const name = o.ship_full_name || o.customer_name || 'Customer'
    const address = [o.ship_house_number, o.ship_street, o.ship_postcode].filter(Boolean).join(', ')
    const totalItems = (o.items || []).reduce((s, i) => s + (i.qty || 0), 0)
    return `<div style="font-family:Arial,sans-serif;max-width:580px;margin:0 auto;padding:28px;page-break-after:always;page-break-inside:avoid;">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:20px;border-bottom:3px solid #1a2e1a;padding-bottom:16px;">
        <div><div style="font-size:26px;font-weight:700;letter-spacing:2px;color:#1a2e1a;">prepcuisines</div>
        <div style="font-size:14px;color:#888;letter-spacing:2px;text-transform:uppercase;margin-top:2px;">Shipping Label</div></div>
        <div style="text-align:right;"><div style="font-size:32px;font-weight:800;color:#1a2e1a;">${o.delivery_day || ''}</div>
        <div style="font-size:14px;color:#888;margin-top:2px;">${totalItems} item${totalItems === 1 ? '' : 's'}</div>
        ${o.dpd_consignment_number ? `<div style="font-size:13px;color:#888;margin-top:2px;">DPD: ${o.dpd_consignment_number}</div>` : ''}</div>
      </div>
      <div><div style="font-size:34px;font-weight:800;color:#1a2e1a;line-height:1.1;">${name}</div>
        ${address ? `<div style="font-size:20px;color:#333;margin-top:10px;line-height:1.6;font-weight:600;">${address}</div>` : ''}
        ${o.ship_phone ? `<div style="font-size:16px;color:#555;margin-top:8px;">${o.ship_phone}</div>` : ''}
      </div>
      ${o.delivery_instructions ? `<div style="margin-top:12px;padding:12px 16px;background:#fff8e1;border-left:4px solid #f39c12;font-size:16px;"><strong>NOTE:</strong> ${o.delivery_instructions}</div>` : ''}
    </div>`
  }

  // Pop-ups are only allowed within a few seconds of the user's click, so
  // for flows with slow DPD calls in the middle we open the window FIRST
  // (openPrintShell) and write the label pages into it once they're ready
  // (finishPrintShell). Never mark an order printed unless the window
  // actually opened.
  const openPrintShell = (): Window | null => {
    const w = window.open('', '_blank')
    if (!w) return null
    w.document.write(
      '<html><head><style>@media print{@page{margin:10mm;}}</style></head><body><p style="font-family:sans-serif;color:#555">Preparing labels…</p></body></html>'
    )
    return w
  }

  // labels4x6: shipping labels only, one per 4in x 6in page with no margins,
  // so they come out on a 4x6 label printer instead of sharing an A4 page
  // with a packing slip. The DPD label is a fixed-size 385px (about 4in)
  // square, so it is scaled to the full 4in width and pinned top-left.
  const finishPrintShell = (w: Window, pages: string[], opts?: { labels4x6?: boolean }) => {
    const labels4x6 = !!opts?.labels4x6
    const pageCss = labels4x6
      ? '@page{size:4in 6in;margin:0;}html,body{margin:0;padding:0;}' +
        '.pc-lbl{width:4in;height:6in;overflow:hidden;position:relative;page-break-after:always;break-after:page;break-inside:avoid;}' +
        '.pc-lbl-in{position:absolute;left:0;top:0;width:700px;transform-origin:0 0;transform:scale(.99) translate(-6px,-27px);}'
      : '@page{margin:10mm;}'
    w.document.open()
    w.document.write(
      `<html><head><style>@media print{${pageCss}#pc-back-to-hub{display:none !important;}}${
        labels4x6 ? '@media screen{.pc-lbl{border-bottom:2px dashed #bbb;}}' : ''
      }</style></head><body>` +
        '<div id="pc-back-to-hub" style="position:sticky;top:0;z-index:999;background:#1a2e1a;padding:10px 16px;display:flex;align-items:center;gap:10px;">' +
        '<button onclick="window.location.href=\'/admin\'" style="background:#c9a84c;color:#1a2e1a;border:none;border-radius:6px;padding:8px 16px;font-weight:700;font-size:13px;cursor:pointer;">&larr; Back to Hub</button>' +
        '<span style="color:#f5f0e8;font-size:12px;">Use this if your browser has no back button (e.g. added to your Home Screen).</span>' +
        '</div>'
    )
    pages.forEach((p) =>
      w.document.write(labels4x6 ? `<div class="pc-lbl"><div class="pc-lbl-in">${p}</div></div>` : p)
    )
    w.document.write('</body></html>')
    w.document.close()
    w.print()
  }

  const printHtmlPages = (pages: string[]): boolean => {
    const w = openPrintShell()
    if (!w) return false
    finishPrintShell(w, pages)
    return true
  }

  const markLabelPrinted = async (orderId: string) => {
    try {
      await fetch('/api/admin/mark-label-printed', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId }),
      })
    } catch {
      // non-critical — the print already happened, this just misses the tick
    }
  }

  // Which delivery day/week to work with — defaults to "all" (every date
  // currently in filteredOrders) but can be narrowed to one specific
  // window so the buttons only touch that day's orders.
  // Delivery date filter: leave both empty for everything, pick just the
  // first date for a single day, add the second for an inclusive range.
  const [printLabelsFrom, setPrintLabelsFrom] = useState('')
  const [printLabelsTo, setPrintLabelsTo] = useState('')

  // Only three date chips ever: the last prep day, the one coming up, and
  // the one after it. Older dates stay reachable through the calendar
  // fields rather than piling up as chips week after week.
  const printLabelsWindowOptions = useMemo(() => {
    const dated = orderTally
      .map((t) => ({ ...t, iso: t.week ? t.week.split('/').reverse().join('-') : '' }))
      .filter((t) => t.iso)
      .sort((a, b) => a.iso.localeCompare(b.iso))
    if (dated.length <= 3) return dated
    const today = new Date().toISOString().slice(0, 10)
    const upcoming = dated.findIndex((t) => t.iso >= today)
    if (upcoming === -1) return dated.slice(-3)
    return dated.slice(Math.max(0, upcoming - 1), Math.max(0, upcoming - 1) + 3)
  }, [orderTally])

  const orderDeliveryDateISO = (o: Order) =>
    o.menu_windows?.week_start_date ? o.menu_windows.week_start_date.slice(0, 10) : null

  const printLabelsOrders = useMemo(() => {
    if (!printLabelsFrom && !printLabelsTo) return filteredOrders
    return filteredOrders.filter((o) => {
      const d = orderDeliveryDateISO(o)
      if (!d) return false
      if (printLabelsFrom && printLabelsTo) return d >= printLabelsFrom && d <= printLabelsTo
      if (printLabelsFrom) return d === printLabelsFrom
      return d <= printLabelsTo
    })
  }, [filteredOrders, printLabelsFrom, printLabelsTo])

  // Everything that actually gets cooked, packed, labelled or driven:
  // cancelled orders and skipped weeks are excluded, so they can never
  // reach the kitchen, a packing slip, a shipping label or the route.
  const deliverableOrders = useMemo(
    () => printLabelsOrders.filter((o) => !o.cancelled && o.status !== 'skipped'),
    [printLabelsOrders]
  )

  // ── Stoke route planner ──────────────────────────────────────────
  const [showStokeRoute, setShowStokeRoute] = useState(false)
  const [stokeRouteStatus, setStokeRouteStatus] = useState<'idle' | 'working' | 'ready'>('idle')
  const [stokeRouteError, setStokeRouteError] = useState<string | null>(null)
  const [stokeRouteStops, setStokeRouteStops] = useState<StokeRouteStop[]>([])
  const [stokeRouteExcluded, setStokeRouteExcluded] = useState<string[]>([])
  const [stokeRouteFirsts, setStokeRouteFirsts] = useState<string[]>([])
  const [stokeRouteLasts, setStokeRouteLasts] = useState<string[]>([])
  // Stops ticked as delivered. Saved with the route so a refresh or logout
  // doesn't lose them; ticking one never emails anyone or touches the order.
  const [stokeRouteDone, setStokeRouteDone] = useState<string[]>([])
  const [stokeRouteOpen, setStokeRouteOpen] = useState<string | null>(null)
  // Drivers: each stop can be assigned to a driver; every driver gets their
  // own optimised run. No drivers added = one single route as before.
  const [stokeDrivers, setStokeDrivers] = useState<string[]>([])
  const [stokeAssign, setStokeAssign] = useState<Record<string, string>>({})
  const [stokeViewDriver, setStokeViewDriver] = useState<string>('all')
  const [stokeNewDriver, setStokeNewDriver] = useState('')
  // Multi-select mode: tick several stops, then assign them all to a driver in one tap.
  const [stokeDriverLinksMsg, setStokeDriverLinksMsg] = useState<string | null>(null)
  const [stokeSelectMode, setStokeSelectMode] = useState(false)
  const [stokeSelected, setStokeSelected] = useState<string[]>([])
  const stokeRouteHydratedFor = useRef<string | null>(null)
  const [stokeEmailsCopied, setStokeEmailsCopied] = useState(false)
  const [stokeTemplateCopied, setStokeTemplateCopied] = useState(false)
  const [stokeRouteLinksCopied, setStokeRouteLinksCopied] = useState(false)
  const [stokeNavApp, setStokeNavApp] = useState<'google' | 'apple' | 'waze'>('google')
  const stokeRouteMapRef = useRef<HTMLDivElement>(null)
  const stokeRouteMapInstance = useRef<any>(null)

  // Stops = Stoke orders in the selected Delivery date, grouped by
  // person+postcode (two orders to one house = one stop, two boxes).
  // Planner lives on Delivery beside the date picker: it routes exactly one
  // selected delivery date — never "all", never a range.
  const stokeRouteSingleDate = printLabelsFrom && !printLabelsTo ? printLabelsFrom : null
  const stokeRouteBaseStops = useMemo(() => {
    const groups = new Map<string, StokeRouteStop>()
    if (!stokeRouteSingleDate) return []
    for (const o of deliverableOrders) {
      if (o.cancelled) continue
      if (!isStokeOrder(o)) continue
      const pc = (o.ship_postcode || '').toUpperCase().replace(/\s+/g, '')
      if (!pc) continue
      const name = (o.ship_full_name || o.customer_name || 'Unknown').trim()
      const key = `${pc}__${name.toLowerCase()}`
      const existing = groups.get(key)
      if (existing) {
        existing.orderCount += 1
        if (o.customer_email && !existing.emails.includes(o.customer_email))
          existing.emails.push(o.customer_email)
        if (o.ship_phone && !(existing.phones || []).includes(o.ship_phone))
          existing.phones = [...(existing.phones || []), o.ship_phone]
      } else {
        groups.set(key, {
          key,
          name,
          address: [o.ship_house_number, o.ship_street].filter(Boolean).join(' '),
          postcode: pc,
          emails: o.customer_email ? [o.customer_email] : [],
          phones: o.ship_phone ? [o.ship_phone] : [],
          orderCount: 1,
          lat: 0,
          lon: 0,
        })
      }
    }
    return Array.from(groups.values()).sort((a, b) => a.name.localeCompare(b.name))
  }, [deliverableOrders, stokeRouteSingleDate])

  const toggleStokePin = (key: string, slot: 'first' | 'last') => {
    if (slot === 'first') {
      setStokeRouteFirsts((prev) =>
        prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
      )
      setStokeRouteLasts((prev) => prev.filter((k) => k !== key))
    } else {
      setStokeRouteLasts((prev) =>
        prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
      )
      setStokeRouteFirsts((prev) => prev.filter((k) => k !== key))
    }
  }

  const optimiseStokeRoute = (
    stops: StokeRouteStop[],
    startPt: { lat: number; lon: number } = STOKE_HQ,
    endPt: { lat: number; lon: number } = STOKE_HQ
  ): StokeRouteStop[] => {
    if (stops.length <= 1) return stops
    // Nearest neighbour from the start anchor, then 2-opt until no improvement.
    const remaining = [...stops]
    const ordered: StokeRouteStop[] = []
    let cur: { lat: number; lon: number } = startPt
    while (remaining.length) {
      let bi = 0
      let bd = Infinity
      remaining.forEach((st, i) => {
        const d = havKm(cur, st)
        if (d < bd) {
          bd = d
          bi = i
        }
      })
      const nxt = remaining.splice(bi, 1)[0]
      ordered.push(nxt)
      cur = nxt
    }
    const pts: { lat: number; lon: number }[] = [startPt, ...ordered, endPt]
    let improved = true
    let guard = 0
    while (improved && guard++ < 80) {
      improved = false
      for (let i = 1; i < pts.length - 2; i++) {
        for (let k = i + 1; k < pts.length - 1; k++) {
          const delta =
            havKm(pts[i - 1], pts[k]) +
            havKm(pts[i], pts[k + 1]) -
            havKm(pts[i - 1], pts[i]) -
            havKm(pts[k], pts[k + 1])
          if (delta < -1e-6) {
            const seg = pts.slice(i, k + 1).reverse()
            pts.splice(i, k - i + 1, ...seg)
            improved = true
          }
        }
      }
    }
    return pts.slice(1, -1) as StokeRouteStop[]
  }

  const buildStokeRoute = async () => {
    setStokeRouteStatus('working')
    setStokeRouteError(null)
    try {
      const stops = stokeRouteBaseStops.filter((st) => !stokeRouteExcluded.includes(st.key))
      if (!stops.length) {
        setStokeRouteStops([])
        setStokeRouteStatus('ready')
        return
      }
      const unique = Array.from(new Set(stops.map((st) => st.postcode)))
      const coords = new Map<string, { lat: number; lon: number }>()
      for (let i = 0; i < unique.length; i += 100) {
        const res = await fetch('https://api.postcodes.io/postcodes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ postcodes: unique.slice(i, i + 100) }),
        })
        const data = await res.json()
        for (const e of data.result || []) {
          if (e.result)
            coords.set(e.query.toUpperCase().replace(/\s+/g, ''), {
              lat: e.result.latitude,
              lon: e.result.longitude,
            })
        }
      }
      const located = stops
        .filter((st) => coords.has(st.postcode))
        .map((st) => ({ ...st, ...coords.get(st.postcode)! }))
      const missing = stops.filter((st) => !coords.has(st.postcode))
      // Stops already ticked as delivered stay at the top in the order they
      // were done; only the remaining stops get re-optimised.
      const doneSet = new Set(stokeRouteDone)
      const driverOf = (key: string) => (stokeDrivers.includes(stokeAssign[key]) ? stokeAssign[key] : '')
      const groupNames = stokeDrivers.length ? [...stokeDrivers, ''] : ['']
      const out: StokeRouteStop[] = []
      const allDone: string[] = []
      for (const g of groupNames) {
        const gStops = located.filter((st) => driverOf(st.key) === g)
        if (!gStops.length) continue
        // Stops already ticked as delivered stay at the top in the order they
        // were done; only the remaining stops get re-optimised.
        const doneStops = stokeRouteStops
          .filter((st) => doneSet.has(st.key) && driverOf(st.key) === g)
          .map((st) => gStops.find((l) => l.key === st.key) || st)
          .filter((st) => stops.some((x) => x.key === st.key))
        const doneKeys = new Set(doneStops.map((st) => st.key))
        const todo = gStops.filter((st) => !doneKeys.has(st.key))
        const byKey = new Map(todo.map((st) => [st.key, st]))
        const firsts = stokeRouteFirsts
          .map((k) => byKey.get(k))
          .filter(Boolean) as StokeRouteStop[]
        const lasts = stokeRouteLasts.map((k) => byKey.get(k)).filter(Boolean) as StokeRouteStop[]
        const pinnedKeys = new Set([...stokeRouteFirsts, ...stokeRouteLasts])
        const middle = todo.filter((st) => !pinnedKeys.has(st.key))
        const startPt = firsts.length
          ? firsts[firsts.length - 1]
          : doneStops.length
            ? doneStops[doneStops.length - 1]
            : STOKE_HQ
        const endPt = lasts.length ? lasts[0] : STOKE_HQ
        out.push(...doneStops, ...firsts, ...optimiseStokeRoute(middle, startPt, endPt), ...lasts)
        allDone.push(...doneKeys)
      }
      setStokeRouteStops(out)
      setStokeRouteDone(allDone)
      setStokeRouteStatus('ready')
      if (missing.length)
        setStokeRouteError(
          `Couldn't place ${missing.map((m) => `${m.name} (${m.postcode})`).join(', ')} — postcode not recognised, so they're NOT on the route. Check and deliver separately.`
        )
    } catch {
      setStokeRouteStatus('idle')
      setStokeRouteError('Route build failed — check your connection and try again.')
    }
  }

  // Wipes the saved route and every Done tick for the selected delivery date,
  // back to a clean slate. Never touches the orders themselves.
  const resetStokeRoute = async () => {
    const date = stokeRouteSingleDate
    if (!date) return
    if (!window.confirm('Reset the route for this date? This clears the built route and all Done ticks.')) return
    stokeRouteHydratedFor.current = null
    setStokeRouteStops([])
    setStokeRouteDone([])
    setStokeRouteExcluded([])
    setStokeRouteFirsts([])
    setStokeRouteLasts([])
    setStokeDrivers([])
    setStokeAssign({})
    setStokeViewDriver('all')
    setStokeRouteOpen(null)
    setStokeRouteError(null)
    setStokeRouteStatus('idle')
    try {
      await fetch(`/api/admin/stoke-route?date=${encodeURIComponent(date)}`, { method: 'DELETE' })
    } catch {}
    stokeRouteHydratedFor.current = date
  }

  const toggleStokeDone = (key: string) =>
    setStokeRouteDone((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]))

  // Load the saved route (stop order + ticked-done stops) for the selected
  // delivery date, so a refresh, logout or crash doesn't lose it.
  useEffect(() => {
    stokeRouteHydratedFor.current = null
    const date = stokeRouteSingleDate
    setStokeRouteOpen(null)
    if (!date) {
      setStokeRouteStops([])
      setStokeRouteDone([])
      setStokeRouteStatus('idle')
      return
    }
    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch(`/api/admin/stoke-route?date=${encodeURIComponent(date)}`, { cache: 'no-store' })
        const data = res.ok ? await res.json() : null
        if (cancelled) return
        const saved = data?.state
        if (saved && Array.isArray(saved.stops) && saved.stops.length) {
          setStokeRouteStops(saved.stops)
          setStokeRouteDone(Array.isArray(saved.done) ? saved.done : [])
          setStokeRouteExcluded(Array.isArray(saved.excluded) ? saved.excluded : [])
          setStokeRouteFirsts(Array.isArray(saved.firsts) ? saved.firsts : [])
          setStokeRouteLasts(Array.isArray(saved.lasts) ? saved.lasts : [])
          setStokeDrivers(Array.isArray(saved.drivers) ? saved.drivers : [])
          setStokeAssign(saved.assign && typeof saved.assign === 'object' ? saved.assign : {})
          setStokeRouteStatus('ready')
        } else {
          setStokeRouteStops([])
          setStokeRouteDone([])
          setStokeRouteExcluded([])
          setStokeRouteFirsts([])
          setStokeRouteLasts([])
          setStokeDrivers([])
          setStokeAssign({})
          setStokeRouteStatus('idle')
        }
        setStokeViewDriver('all')
        stokeRouteHydratedFor.current = date
      } catch {
        // If loading fails we leave things as they are and don't save over the stored route.
      }
    })()
    return () => {
      cancelled = true
    }
  }, [stokeRouteSingleDate])

  // Save whenever the built route or the done ticks change.
  useEffect(() => {
    const date = stokeRouteSingleDate
    if (!date || stokeRouteHydratedFor.current !== date) return
    if (!stokeRouteStops.length && !stokeRouteDone.length) return
    const t = setTimeout(() => {
      fetch('/api/admin/stoke-route', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date,
          state: {
            stops: stokeRouteStops,
            done: stokeRouteDone,
            excluded: stokeRouteExcluded,
            firsts: stokeRouteFirsts,
            lasts: stokeRouteLasts,
            drivers: stokeDrivers,
            assign: stokeAssign,
          },
        }),
      }).catch(() => {})
    }, 600)
    return () => clearTimeout(t)
  }, [stokeRouteStops, stokeRouteDone, stokeRouteExcluded, stokeRouteFirsts, stokeRouteLasts, stokeDrivers, stokeAssign, stokeRouteSingleDate])

  // Stops grouped per driver (one group when no drivers are set up).
  const stokeRouteGroups = useMemo(() => {
    if (!stokeRouteStops.length) return [] as { driver: string; stops: StokeRouteStop[] }[]
    if (!stokeDrivers.length) return [{ driver: '', stops: stokeRouteStops }]
    const driverOf = (key: string) => (stokeDrivers.includes(stokeAssign[key]) ? stokeAssign[key] : '')
    return [...stokeDrivers, '']
      .map((d) => ({ driver: d, stops: stokeRouteStops.filter((st) => driverOf(st.key) === d) }))
      .filter((g) => g.stops.length)
  }, [stokeRouteStops, stokeDrivers, stokeAssign])

  const stokeNumByKey = useMemo(() => {
    const m = new Map<string, number>()
    stokeRouteGroups.forEach((g) => g.stops.forEach((st, i) => m.set(st.key, i + 1)))
    return m
  }, [stokeRouteGroups])

  const stokeGroupKm = (stops: StokeRouteStop[]) => {
    if (!stops.length) return 0
    let km = 0
    let cur: { lat: number; lon: number } = STOKE_HQ
    for (const st of stops) {
      km += havKm(cur, st)
      cur = st
    }
    return km + havKm(cur, STOKE_HQ)
  }

  const stokeRouteKm = useMemo(
    () =>
      stokeRouteGroups
        .filter((g) => stokeViewDriver === 'all' || g.driver === stokeViewDriver)
        .reduce((sum, g) => sum + stokeGroupKm(g.stops), 0),
    [stokeRouteGroups, stokeViewDriver]
  )

  const stokeRouteLegs = useMemo(() => {
    const legs: { label: string; url: string }[] = []
    for (const g of stokeRouteGroups) {
      if (stokeViewDriver !== 'all' && g.driver !== stokeViewDriver) continue
      const pts = [STOKE_HQ, ...g.stops.map((st) => ({ lat: st.lat, lon: st.lon })), STOKE_HQ]
      const MAX = 10
      let start = 0
      let n = 0
      while (start < pts.length - 1) {
        const end = Math.min(start + MAX - 1, pts.length - 1)
        n += 1
        legs.push({
          label: `${g.driver ? g.driver + ' \u00b7 ' : ''}Leg ${n}`,
          url:
            'https://www.google.com/maps/dir/' +
            pts
              .slice(start, end + 1)
              .map((pt) => `${pt.lat.toFixed(6)},${pt.lon.toFixed(6)}`)
              .join('/'),
        })
        start = end
      }
    }
    return legs
  }, [stokeRouteGroups, stokeViewDriver])

  const stokeRouteEmails = useMemo(() => {
    const set = new Set<string>()
    for (const st of stokeRouteBaseStops) {
      if (stokeRouteExcluded.includes(st.key)) continue
      st.emails.forEach((e) => e && set.add(e))
    }
    return Array.from(set)
  }, [stokeRouteBaseStops, stokeRouteExcluded])

  const stokeDeliveryDayLabel = useMemo(() => {
    if (!stokeRouteSingleDate) return 'Select a date'
    const d = new Date(stokeRouteSingleDate)
    return Number.isNaN(d.getTime())
      ? 'Select a date'
      : d.toLocaleDateString('en-GB', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })
  }, [stokeRouteSingleDate])

  const stokeEmailTemplate = `Subject: Your prepcuisines delivery — ${stokeDeliveryDayLabel}

Hi,

A quick update on your prepcuisines order: your meals are out for delivery on ${stokeDeliveryDayLabel} and should arrive between [START TIME] and [END TIME].

Everything is cooked fresh the day before and delivered chilled — pop your meals straight into the fridge when they arrive. If you won't be in, just reply to this email and let us know a safe place to leave your box.

Any questions at all, reply to this email and we'll sort it.

Thanks,
Bukr / prepcuisines`

  const copyStokeEmails = async () => {
    try {
      await navigator.clipboard.writeText(stokeRouteEmails.join(', '))
      setStokeEmailsCopied(true)
      setTimeout(() => setStokeEmailsCopied(false), 2000)
    } catch {}
  }

  const copyStokeTemplate = async () => {
    try {
      await navigator.clipboard.writeText(stokeEmailTemplate)
      setStokeTemplateCopied(true)
      setTimeout(() => setStokeTemplateCopied(false), 2000)
    } catch {}
  }

  const stokeNavUrl = (app: 'google' | 'apple' | 'waze', lat: number, lon: number) =>
    app === 'google'
      ? `https://www.google.com/maps/dir/?api=1&destination=${lat.toFixed(6)},${lon.toFixed(6)}`
      : app === 'apple'
        ? `https://maps.apple.com/?daddr=${lat.toFixed(6)},${lon.toFixed(6)}&dirflg=d`
        : `https://waze.com/ul?ll=${lat.toFixed(6)},${lon.toFixed(6)}&navigate=yes`

  // One private link per driver. Waits for the route to be saved first so the
  // driver page always reads the latest stops, then copies "Name: link" lines.
  const shareDriverLinks = async (only?: string) => {
    const date = stokeRouteSingleDate
    if (!date || !stokeDrivers.length) return
    setStokeDriverLinksMsg('Creating links…')
    try {
      await fetch('/api/admin/stoke-route', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date,
          state: {
            stops: stokeRouteStops,
            done: stokeRouteDone,
            excluded: stokeRouteExcluded,
            firsts: stokeRouteFirsts,
            lasts: stokeRouteLasts,
            drivers: stokeDrivers,
            assign: stokeAssign,
          },
        }),
      })
      const res = await fetch('/api/admin/driver-links', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date, drivers: stokeDrivers }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'failed')
      const picked = (data.links as { driver: string; token: string }[]).filter((l) => !only || l.driver === only)
      // A single driver's copy is just the link, so it can be pasted straight into a message.
      const text = only
        ? picked.map((l) => `${window.location.origin}/driver/${l.token}`).join('\n')
        : picked.map((l) => `${l.driver}: ${window.location.origin}/driver/${l.token}`).join('\n')
      await navigator.clipboard.writeText(text)
      setStokeDriverLinksMsg(only ? `Copied ${only}'s link` : `Copied ${picked.length} driver link${picked.length === 1 ? '' : 's'}`)
    } catch {
      setStokeDriverLinksMsg('Could not create links, try again')
    }
    setTimeout(() => setStokeDriverLinksMsg(null), 3000)
  }

  // Stops a driver ticks done on their phone show up here too.
  useEffect(() => {
    const date = stokeRouteSingleDate
    if (!showStokeRoute || !date || !stokeDrivers.length) return
    const pull = async () => {
      try {
        const res = await fetch(`/api/admin/driver-links?date=${encodeURIComponent(date)}`, { cache: 'no-store' })
        if (!res.ok) return
        const data = await res.json()
        const fromDrivers: string[] = (data.links || []).flatMap((l: { done: string[] }) => l.done || [])
        if (!fromDrivers.length) return
        setStokeRouteDone((prev) => {
          const add = fromDrivers.filter((k) => !prev.includes(k))
          return add.length ? [...prev, ...add] : prev
        })
      } catch {}
    }
    pull()
    const t = setInterval(pull, 30000)
    return () => clearInterval(t)
  }, [showStokeRoute, stokeRouteSingleDate, stokeDrivers.length])

  const copyStokeRouteLinks = async () => {
    const appName =
      stokeNavApp === 'google' ? 'Google Maps' : stokeNavApp === 'apple' ? 'Apple Maps' : 'Waze'
    const groups = stokeRouteGroups.filter((g) => stokeViewDriver === 'all' || g.driver === stokeViewDriver)
    const lines: string[] = []
    for (const g of groups) {
      const legs = stokeRouteLegs.filter((l) => (g.driver ? l.label.startsWith(g.driver + ' \u00b7 ') : !l.label.includes('\u00b7')))
      lines.push(
        `prepcuisines Stoke run${g.driver ? ` \u2014 ${g.driver}` : ''} \u2014 ${stokeDeliveryDayLabel} (${g.stops.length} stops, ~${stokeGroupKm(g.stops).toFixed(1)} km \u2014 ${appName})`,
        'Start: Kitchen \u2014 102A Sun Street, ST1 4JR',
        '',
        ...(stokeNavApp === 'google' ? [...legs.map((l) => `${l.label}: ${l.url}`), ''] : []),
        ...g.stops.map(
          (st, i) =>
            `${i + 1}. ${st.name}${st.orderCount > 1 ? ` \u00d7${st.orderCount}` : ''} \u2014 ${st.address}, ${st.postcode}` +
            (stokeNavApp === 'google' ? '' : `\n${stokeNavUrl(stokeNavApp, st.lat, st.lon)}`)
        ),
        '',
        'End: back to Kitchen \u2014 102A Sun Street',
        ''
      )
    }
    try {
      await navigator.clipboard.writeText(lines.join('\n').trim())
      setStokeRouteLinksCopied(true)
      setTimeout(() => setStokeRouteLinksCopied(false), 2000)
    } catch {}
  }

  // Mini map for the optimised route (Leaflet from CDN, shared with Map tab).
  useEffect(() => {
    if (!showStokeRoute || stokeRouteStatus !== 'ready' || stokeRouteStops.length === 0) return
    const render = () => {
      const L = (window as any).L
      if (!L || !stokeRouteMapRef.current) return
      if (stokeRouteMapInstance.current) {
        stokeRouteMapInstance.current.remove()
        stokeRouteMapInstance.current = null
      }
      const map = L.map(stokeRouteMapRef.current, { scrollWheelZoom: false })
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(map)
      const mk = (lat: number, lon: number, label: string, cls: string) =>
        L.marker([lat, lon], {
          icon: L.divIcon({
            className: '',
            html: `<div class="stoke-route-pin ${cls}">${label}</div>`,
            iconSize: [26, 26],
            iconAnchor: [13, 13],
          }),
        }).addTo(map)
      mk(STOKE_HQ.lat, STOKE_HQ.lon, 'K', 'stoke-route-pin-hq').bindTooltip('Kitchen — Sun Street')
      const colours = ['#2d3510', '#c2410c', '#1d4ed8', '#7e22ce', '#0f766e', '#be123c']
      const allPts: number[][] = [[STOKE_HQ.lat, STOKE_HQ.lon]]
      stokeRouteGroups.forEach((g, gi) => {
        // Picking a driver shows only their stops and route; All shows everyone.
        if (stokeViewDriver !== 'all' && g.driver !== stokeViewDriver) return
        g.stops.forEach((st, i) =>
          mk(st.lat, st.lon, String(i + 1), '').bindTooltip(
            `${g.driver ? g.driver + ' \u00b7 ' : ''}${i + 1}. ${st.name} \u2014 ${st.postcode}`
          )
        )
        const gl = [
          [STOKE_HQ.lat, STOKE_HQ.lon],
          ...g.stops.map((st) => [st.lat, st.lon]),
          [STOKE_HQ.lat, STOKE_HQ.lon],
        ]
        L.polyline(gl, { color: colours[gi % colours.length], weight: 3, opacity: 0.75 }).addTo(map)
        allPts.push(...gl)
      })
      map.fitBounds(allPts, { padding: [24, 24] })
      stokeRouteMapInstance.current = map
    }
    const w = window as any
    if (w.L) {
      render()
      return
    }
    if (!document.querySelector('link[href*="leaflet.css"]')) {
      const link = document.createElement('link')
      link.rel = 'stylesheet'
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'
      document.head.appendChild(link)
    }
    const existing = document.querySelector('script[src*="leaflet"]') as HTMLScriptElement | null
    if (existing) {
      existing.addEventListener('load', render)
      return () => existing.removeEventListener('load', render)
    }
    const script = document.createElement('script')
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'
    script.onload = render
    document.body.appendChild(script)
  }, [showStokeRoute, stokeRouteStatus, stokeRouteStops, stokeRouteGroups, stokeViewDriver])

  const matchesOrderState = (o: Order, state: 'all' | 'live' | 'skipped' | 'cancelled' | 'cash') =>
    state === 'all'
      ? true
      : state === 'cancelled'
        ? !!o.cancelled
        : state === 'cash'
          ? !!o.cash_order
          : state === 'skipped'
            ? !o.cancelled && o.status === 'skipped'
            : !o.cancelled && o.status !== 'skipped'

  const locationScopedOrders = useMemo(() => {
    const byState = printLabelsOrders.filter((o) => matchesOrderState(o, orderStateFilter))
    if (locationFilter === 'all') return byState
    return byState.filter((o) => {
      const isStoke = isStokeOrder(o)
      return locationFilter === 'st' ? isStoke : !isStoke
    })
  }, [printLabelsOrders, locationFilter, orderStateFilter])

  // Draw 200 at a time. "Select all" only ever picks the ones on screen.
  const [ordersShown, setOrdersShown] = useState(200)
  useEffect(
    () => setOrdersShown(200),
    [orderSearch, ordersView, orderStateFilter, locationFilter, printLabelsFrom, printLabelsTo]
  )
  const visibleOrders = useMemo(() => locationScopedOrders.slice(0, ordersShown), [locationScopedOrders, ordersShown])

  const printLabelsStokeCount = useMemo(
    () => deliverableOrders.filter(isStokeOrder).length,
    [deliverableOrders]
  )

  const outstandingShippingCount = useMemo(
    () => deliverableOrders.filter((o) => !isStokeOrder(o) && !o.label_printed_at).length,
    [deliverableOrders]
  )
  const outstandingStokeCount = useMemo(
    () => deliverableOrders.filter((o) => isStokeOrder(o) && !o.label_printed_at).length,
    [deliverableOrders]
  )

  const printSingleStokePackingLabel = (o: Order) => {
    if (!printHtmlPages([generatePackingSlipHtml(o)])) {
      setPrintLabelsError('Pop-up blocked — allow pop-ups for this site, then try again.')
      return
    }
    markLabelPrinted(o.id)
    loadOrders()
  }

  // Shipping label only, on its own 4x6 page. The packing slip is printed
  // separately (Print Packing Slips) so the two never share a page.
  const printSingleShippingLabel = async (o: Order) => {
    setPrintLabelsError(null)
    const shell = openPrintShell()
    if (!shell) {
      setPrintLabelsError('Pop-up blocked — allow pop-ups for this site, then try again. Nothing was sent to DPD.')
      return
    }
    let shipmentId = o.dpd_shipment_id
    if (!shipmentId) {
      const res = await fetch('/api/admin/create-dpd-shipment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: o.id }),
      })
      const data = await res.json()
      if (!res.ok) {
        shell.close()
        setPrintLabelsError(`${o.customer_name}: ${data.error || 'Failed to create shipment'}`)
        return
      }
      shipmentId = data.shipmentId
    }
    let labelRes = await fetch(`/api/admin/get-dpd-label?orderId=${o.id}`, { cache: 'no-store' })
    let labelData = await labelRes.json()
    if (!labelRes.ok && String(labelData.error || '').toLowerCase().includes('not found')) {
      const recreate = await fetch('/api/admin/create-dpd-shipment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: o.id, forceNew: true }),
      })
      const recreateData = await recreate.json().catch(() => ({}))
      if (recreate.ok) {
        labelRes = await fetch(`/api/admin/get-dpd-label?orderId=${o.id}`, { cache: 'no-store' })
        labelData = await labelRes.json()
      } else {
        labelData = {
          error: `${labelData.error} — auto-recreate also failed: ${recreateData.error || `HTTP ${recreate.status}`}`,
        }
      }
    }
    if (!labelRes.ok || !labelData.labels?.[0]) {
      shell.close()
      setPrintLabelsError(`${o.customer_name}: ${labelData.error || 'Could not fetch label'}`)
      return
    }
    finishPrintShell(shell, [labelData.labels[0]], { labels4x6: true })
    markLabelPrinted(o.id)
    loadOrders()
  }

  const printAllStokePackingLabels = () => {
    const stokeOrders = deliverableOrders.filter((o) => isStokeOrder(o) && !o.label_printed_at)
    if (!stokeOrders.length) {
      const totalStoke = deliverableOrders.filter(isStokeOrder).length
      setPrintLabelsError(
        totalStoke > 0
          ? `All ${totalStoke} Stoke packing labels in the selected date are already marked as printed. Reprint individually from the table, or reset their printed status if they never actually came out.`
          : 'No Stoke-on-Trent orders in the selected date'
      )
      return
    }
    if (!printHtmlPages(stokeOrders.map(generatePackingSlipHtml))) {
      setPrintLabelsError('Pop-up blocked — allow pop-ups for this site, then try again.')
      return
    }
    stokeOrders.forEach((o) => markLabelPrinted(o.id))
    loadOrders()
  }

  // New boxes (Oct 2026): small <=6 items (unchanged), medium 7-8, large
  // 9+. Delivery line excluded from the count, same as everywhere else
  // box size is worked out.
  const boxSizeForOrder = (o: Order): 'small' | 'medium' | 'large' => {
    const totalItems = (o.items || [])
      .filter((i) => i.name && i.name !== 'Delivery')
      .reduce((s, i) => s + (i.qty || 0), 0)
    if (totalItems <= 6) return 'small'
    if (totalItems <= 8) return 'medium'
    return 'large'
  }

  // Batch packing slips for one region, slips ONLY: no DPD shipment is
  // created and label_printed_at is left untouched, so the outstanding
  // shipping/packing-label counters above are unaffected. Safe to re-run.
  // boxSize only applies to nationwide (Stoke uses bags, not boxes) - lets
  // slips be printed grouped by box size so they can be packed together.
  const printPackingSlipsForRegion = async (region: 'stoke' | 'nationwide', boxSize?: 'small' | 'medium' | 'large') => {
    const regionOrders = deliverableOrders
      .filter((o) => (region === 'stoke' ? isStokeOrder(o) : !isStokeOrder(o)))
      .filter((o) => (region === 'nationwide' && boxSize ? boxSizeForOrder(o) === boxSize : true))
      .sort((a, b) => (a.customer_name || '').localeCompare(b.customer_name || ''))
    if (!regionOrders.length) {
      setPrintLabelsError(
        region === 'stoke'
          ? 'No Stoke-on-Trent orders in the selected date'
          : boxSize
            ? `No ${boxSize} nationwide orders in the selected date`
            : 'No nationwide orders in the selected date'
      )
      return
    }
    setPrintLabelsError(null)
    // Packing slips only - shipping labels are printed separately on 4x6.
    printHtmlPages(regionOrders.map(generatePackingSlipHtml))
  }

  // ── Bulk order selection & actions ───────────────────────────────
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([])
  const [bulkStatus, setBulkStatus] = useState<'idle' | 'working'>('idle')
  const [bulkMessage, setBulkMessage] = useState<string | null>(null)

  const toggleOrderSelected = (id: string) =>
    setSelectedOrderIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )

  const selectedOrders = useMemo(
    () => filteredOrders.filter((o) => selectedOrderIds.includes(o.id)),
    [filteredOrders, selectedOrderIds]
  )

  // Same endpoint the single-order view uses, run across the selection.
  const bulkPatch = async (action: string, payload: any, label: string) => {
    if (!selectedOrders.length || bulkStatus === 'working') return
    setBulkStatus('working')
    setBulkMessage(null)
    let ok = 0
    const failed: string[] = []
    for (const o of selectedOrders) {
      try {
        const res = await fetch('/api/admin/order-detail', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: o.id, action, payload }),
        })
        if (res.ok) ok++
        else failed.push(o.customer_name || o.id)
      } catch {
        failed.push(o.customer_name || o.id)
      }
    }
    setBulkStatus('idle')
    setBulkMessage(
      `${label}: ${ok} done${failed.length ? ` — failed for ${failed.join(', ')}` : ''}`
    )
    loadOrders()
  }

  const bulkCollectCash = async () => {
    const targets = selectedOrders.filter((o) => o.cash_order && !o.cash_collected)
    if (!targets.length || bulkStatus === 'working') return
    setBulkStatus('working')
    setBulkMessage(null)
    let ok = 0
    const failed: string[] = []
    for (const o of targets) {
      try {
        const res = await fetch('/api/admin/order-detail', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: o.id, action: 'set_cash_collected', payload: { value: true } }),
        })
        if (res.ok) ok++
        else failed.push(o.customer_name || o.id)
      } catch {
        failed.push(o.customer_name || o.id)
      }
    }
    setBulkStatus('idle')
    setBulkMessage(
      `Cash collected: ${ok} done${failed.length ? ` — failed for ${failed.join(', ')}` : ''}`
    )
    loadOrders()
  }

  const bulkSendEmail = async (emailType: 'confirmation' | 'fulfilled') => {
    if (!selectedOrders.length || bulkStatus === 'working') return
    setBulkStatus('working')
    setBulkMessage(null)
    let ok = 0
    const failed: string[] = []
    for (const o of selectedOrders) {
      try {
        const res = await fetch('/api/admin/send-order-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ orderId: o.id, emailType }),
        })
        if (res.ok) ok++
        else failed.push(o.customer_name || o.id)
      } catch {
        failed.push(o.customer_name || o.id)
      }
    }
    setBulkStatus('idle')
    setBulkMessage(
      `${emailType === 'confirmation' ? 'Confirmation' : 'Fulfilled'} emails: ${ok} sent${failed.length ? ` — failed for ${failed.join(', ')}` : ''}`
    )
  }

  const bulkPrintPackingSlips = () => {
    if (!selectedOrders.length) return
    const sorted = [...selectedOrders].sort((a, b) =>
      (a.customer_name || '').localeCompare(b.customer_name || '')
    )
    if (!printHtmlPages(sorted.map(generatePackingSlipHtml))) {
      setBulkMessage('Pop-up blocked — allow pop-ups for this site, then try again.')
    }
  }

  // Fill a recurring manual order by hand into a chosen delivery date.
  const fillManualOrder = async (recurringId: string, targetWindowId: string) => {
    if (!targetWindowId) {
      setFillManualStatus('Pick a delivery date first.')
      return
    }
    setFillManualBusyId(recurringId)
    setFillManualStatus(null)
    try {
      const res = await fetch('/api/admin/fill-manual-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recurringId, targetWindowId }),
      })
      const data = await res.json()
      if (!res.ok) {
        setFillManualStatus(data.error || 'Could not create the order')
      } else {
        setFillManualStatus(
          `Created #PC-${data.orderNumber} — ${data.mealsAdded} meals, ${money(data.total)}` +
            (data.unavailable?.length
              ? ` · not on that menu: ${data.unavailable.join(', ')} — add substitutes in the order`
              : '')
        )
        loadOrders()
      }
    } catch {
      setFillManualStatus('Network error — please try again')
    }
    setFillManualBusyId(null)
  }

  // Re-print labels that are ALREADY generated (have a DPD shipment): fetches
  // each existing label and prints it on its own 4x6 page. Never creates a
  // shipment and never changes printed status, so it is safe to run any time
  // and never touches the orders that are still failing/outstanding.
  const printGeneratedShippingLabels = async () => {
    const generated = deliverableOrders
      .filter((o) => !isStokeOrder(o) && !!o.dpd_shipment_id)
      .sort((a, b) => (a.customer_name || '').localeCompare(b.customer_name || ''))
    if (!generated.length) {
      setPrintLabelsError('No generated shipping labels yet for the selected date.')
      return
    }
    const shell = openPrintShell()
    if (!shell) {
      setPrintLabelsError('Pop-up blocked — allow pop-ups for this site, then try again.')
      return
    }
    setPrintLabelsStatus('working')
    setPrintLabelsError(null)
    const pages: string[] = []
    const skipped: string[] = []
    let done = 0
    const results = await mapLimit(generated, 5, async (o) => {
      let label: string | null = null
      let err: string | null = null
      try {
        const res = await fetch(`/api/admin/get-dpd-label?orderId=${o.id}`, { cache: 'no-store' })
        const data = await res.json().catch(() => ({}))
        if (!res.ok || !data.labels?.[0]) err = `${o.customer_name}: ${data.error || 'could not fetch label'}`
        else label = data.labels[0]
      } catch {
        err = `${o.customer_name}: network error`
      }
      done++
      setPrintLabelsProgress(`${done} of ${generated.length}`)
      return { o, label, err }
    })
    for (const r of results) {
      if (r.label) pages.push(r.label)
      else if (r.err) skipped.push(r.err)
    }
    setPrintLabelsStatus('idle')
    setPrintLabelsProgress('')
    if (pages.length > 0) finishPrintShell(shell, pages, { labels4x6: true })
    else shell.close()
    if (skipped.length > 0) {
      setPrintLabelsError(`${skipped.length} generated label${skipped.length === 1 ? '' : 's'} could not be pulled up: ${skipped.join('; ')}`)
    }
  }

  // boxSize given: every nationwide order of that box size (reprints included,
  // sorted by name so the labels line up with the same box size's slips).
  // No boxSize: only labels not yet printed, as before.
  const printAllShippingLabels = async (boxSize?: 'small' | 'medium' | 'large') => {
    const shippingOrders = boxSize
      ? deliverableOrders
          .filter((o) => !isStokeOrder(o) && boxSizeForOrder(o) === boxSize)
          .sort((a, b) => (a.customer_name || '').localeCompare(b.customer_name || ''))
      : // Only orders whose label hasn't been printed yet — already-done ones
        // keep their ✓ and never get redone (reprint individually if needed).
        deliverableOrders.filter((o) => !isStokeOrder(o) && !o.label_printed_at)
    if (!shippingOrders.length) {
      const totalNonStoke = deliverableOrders.filter((o) => !isStokeOrder(o)).length
      setPrintLabelsError(
        boxSize
          ? `No ${boxSize} nationwide orders in the selected date`
          : totalNonStoke > 0
            ? `All ${totalNonStoke} non-Stoke labels in the selected date are already marked as printed. Reprint individually from the table, or reset their printed status if they never actually came out.`
            : 'No non-Stoke orders in the selected date'
      )
      return
    }
    const shell = openPrintShell()
    if (!shell) {
      setPrintLabelsError('Pop-up blocked — allow pop-ups for this site, then try again. Nothing was sent to DPD.')
      return
    }
    setPrintLabelsStatus('working')
    setPrintLabelsError(null)
    const labelPages: string[] = []
    const printedOrderIds: string[] = []
    const failures: string[] = []

    for (let i = 0; i < shippingOrders.length; i++) {
      const o = shippingOrders[i]
      setPrintLabelsProgress(`${i + 1} of ${shippingOrders.length} — ${o.customer_name}`)
      try {
        let shipmentId = o.dpd_shipment_id
        if (!shipmentId) {
          const res = await fetch('/api/admin/create-dpd-shipment', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ orderId: o.id }),
          })
          const data = await res.json()
          if (!res.ok) {
            failures.push(`${o.customer_name}: ${data.error || 'Failed to create shipment'}`)
            continue
          }
          shipmentId = data.shipmentId
        }
        let labelRes = await fetch(`/api/admin/get-dpd-label?orderId=${o.id}`, {
          cache: 'no-store',
        })
        let labelData = await labelRes.json()
        if (!labelRes.ok && String(labelData.error || '').toLowerCase().includes('not found')) {
          // Stale shipment id — DPD has swept the old booking. Create a
          // fresh shipment for this order and retry the label once.
          const recreate = await fetch('/api/admin/create-dpd-shipment', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ orderId: o.id, forceNew: true }),
          })
          const recreateData = await recreate.json().catch(() => ({}))
          if (recreate.ok) {
            labelRes = await fetch(`/api/admin/get-dpd-label?orderId=${o.id}`, {
              cache: 'no-store',
            })
            labelData = await labelRes.json()
          } else {
            labelData = {
              error: `${labelData.error} — auto-recreate also failed: ${recreateData.error || `HTTP ${recreate.status}`}`,
            }
          }
        }
        if (!labelRes.ok || !labelData.labels?.[0]) {
          failures.push(`${o.customer_name}: ${labelData.error || 'Could not fetch label'}`)
          continue
        }
        // Label only, one per 4x6 page; slips are printed separately.
        labelPages.push(labelData.labels[0])
        printedOrderIds.push(o.id)
      } catch {
        failures.push(`${o.customer_name}: network error`)
      }
    }

    setPrintLabelsStatus('idle')
    setPrintLabelsProgress('')

    if (labelPages.length > 0) {
      finishPrintShell(shell, labelPages, { labels4x6: true })
      await Promise.all(printedOrderIds.map(markLabelPrinted))
    } else {
      shell.close()
    }
    loadOrders()

    if (failures.length > 0) {
      setPrintLabelsError(
        `${failures.length} label${failures.length === 1 ? '' : 's'} failed — never skip these, retry individually below: ${failures.join('; ')}`
      )
    }
  }

  const stokeOrderCount = useMemo(
    () => deliverableOrders.filter(isStokeOrder).length,
    [deliverableOrders]
  )

  // DPD only charges for deliveries outside Stoke-on-Trent — those are
  // done in-house. So this always counts non-Stoke orders from the
  // current search/order set, regardless of which location toggle is
  // selected, since that's the real cost driver either way. (Orders
  // force-flagged local are excluded too, since they're also handled
  // in-house rather than via DPD.)
  const outsideStokeCount = useMemo(
    () => filteredOrders.filter((o) => !isStokeOrder(o)).length,
    [filteredOrders]
  )
  const DPD_COST_PER_DELIVERY = 7.95
  const dpdEstimate = outsideStokeCount * DPD_COST_PER_DELIVERY

  if (checkingAuth) {
    return (
      <div className="pc-admin-root">
        <div className="pc-admin-shell pc-admin-center">
          <div className="pc-admin-loading">Loading…</div>
          <Styles />
        </div>
      </div>
    )
  }

  if (!authenticated) {
    return (
      <div className="pc-admin-root">
        <div className="pc-admin-shell pc-admin-center">
        <div className="login-card">
          <div className="login-eyebrow">prepcuisines</div>
          <h1 className="login-title">Admin</h1>
          <form onSubmit={login}>
            <label htmlFor="admin-password" className="field-label">
              Password
            </label>
            <input
              id="admin-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="text-input"
              autoFocus
            />
            {loginError && <p className="error-text">{loginError}</p>}
            <button type="submit" className="btn-primary btn-full">
              Log in
            </button>
          </form>
        </div>
        <Styles />
        </div>
      </div>
    )
  }

  return (
    <div className="pc-admin-root">
      <header className="pc-topbar">
        <div className="pc-topbar-left">
          <button
            className="pc-topbar-hamburger"
            aria-label="Open menu"
            onClick={() => setMobileNavOpen((v) => !v)}
          >
            ☰
          </button>
          <span className="pc-topbar-logo">prepcuisines</span>
          <button
            className="pc-topbar-icon-btn pc-topbar-refresh"
            aria-label="Refresh data"
            title="Refresh data"
            onClick={refreshCurrentTab}
            disabled={refreshing}
          >
            <span className={refreshing ? 'pc-refresh-spin' : undefined}>🔄</span>
          </button>
        </div>
        <form
          className="pc-topbar-search"
          onSubmit={(e) => {
            e.preventDefault()
            if (!topSearchValue.trim()) return
            setTab('customers')
            setCustomerSearch(topSearchValue.trim())
            setTopSearchValue('')
          }}
        >
          <input
            className="pc-topbar-search-input"
            placeholder="Search customers, orders…"
            value={topSearchValue}
            onChange={(e) => setTopSearchValue(e.target.value)}
            aria-label="Search"
          />
          <kbd className="pc-topbar-search-kbd">⌘K</kbd>
        </form>
        <div className="pc-topbar-right">
          <div className="pc-topbar-notif-wrap">
            <button
              className="pc-topbar-icon-btn"
              aria-label="Notifications"
              onClick={() => setShowNotifications((v) => !v)}
            >
              🔔
              {topAlertsCount > 0 && <span className="pc-topbar-badge">{topAlertsCount}</span>}
            </button>
            {showNotifications && (
              <div className="pc-topbar-notif-dropdown">
                {topAlertsCount > 0 ? (
                  <button
                    className="pc-topbar-notif-item"
                    onClick={() => {
                      setShowNotifications(false)
                      setTab('payment-issues')
                    }}
                  >
                    {topAlertsCount} unresolved failed payment{topAlertsCount !== 1 ? 's' : ''}
                  </button>
                ) : (
                  <div className="pc-topbar-notif-empty">No alerts right now</div>
                )}
              </div>
            )}
          </div>
          <span className="pc-topbar-store-pill">prepcuisines</span>
        </div>
      </header>

      <div className="pc-admin-shell">
      {mobileNavOpen && (
        <div className="pc-sidebar-backdrop" onClick={() => setMobileNavOpen(false)} />
      )}

      <aside className={`sidebar ${mobileNavOpen ? 'sidebar-mobile-open' : ''}`}>
        <nav className="sidebar-nav">
          {(
            [
              { key: 'overview', label: 'Home' },
              { key: 'orders', label: 'Orders' },
              { key: 'requests', label: 'Requests' },
              { key: 'delivery', label: 'Delivery' },
              { key: 'cook-sheet', label: 'Kitchen' },
              { key: 'customers', label: 'Customers' },
              { key: 'extras', label: 'Extras' },
              { key: 'payment-issues', label: 'Payment issues' },
              { key: 'email-marketing', label: 'Email Marketing' },
              { key: 'menu', label: 'Products' },
              { key: 'insights', label: 'Analytics' },
              { key: 'calendar', label: 'Calendar' },
              { key: 'creators', label: 'Creators' },
              { key: 'costs', label: 'Costs' },
              { key: 'bills', label: 'Bills' },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              onClick={() => {
                setTab(t.key)
                setMobileNavOpen(false)
              }}
              className={`sidebar-link ${tab === t.key ? 'sidebar-link-active' : ''}`}
              aria-current={tab === t.key ? 'page' : undefined}
            >
              {t.label}
              {t.key === 'requests' && requestsWaiting > 0 && (
                <span className="pc-topbar-badge" style={{ marginLeft: 6 }}>
                  {requestsWaiting}
                </span>
              )}
              {t.key === 'payment-issues' && topAlertsCount > 0 && (
                <span className="pc-topbar-badge" style={{ marginLeft: 6 }}>
                  {topAlertsCount}
                </span>
              )}
            </button>
          ))}
        </nav>
      </aside>

      <main className="main-content">
        <ReminderPopup />
        <TodayTasksPopup onOpenCalendar={() => setTab('calendar')} />
        {tab === 'overview' && overview && (
          <div className="pc-home-compact">
            <HomeChart
              toolbarRight={
                <button
                  className="segment-pill"
                  aria-label="Change dates"
                  onClick={() => setShowHomePresets((v) => !v)}
                >
                  📅 {homeRangeLabel()} ▾
                </button>
              }
              belowToolbar={
                showHomePresets ? (
                  <div className="pc-home-range" style={{ margin: '0 0 12px' }}>
<div className="pc-modal-inline-row" style={{ flexWrap: 'wrap' }}>
              {(
                [
                  ['today', 'Today'],
                  ['yesterday', 'Yesterday'],
                  ['7d', 'Last 7 days'],
                  ['30d', 'Last 30 days'],
                  ['90d', 'Last 90 days'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  className={`segment-pill ${homeRangePreset === key ? 'segment-pill-active' : ''}`}
                  onClick={() => {
                    setHomeRangePreset(key)
                    setShowHomePresets(false)
                  }}
                >
                  {label}
                </button>
              ))}
              <button
                className={`segment-pill ${homeRangePreset === 'custom' ? 'segment-pill-active' : ''}`}
                aria-label="Custom date range"
                onClick={() => setShowHomeDates((v) => !v)}
              >
                {homeRangePreset === 'custom' && homeFrom
                  ? `📅 ${new Date(homeFrom).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit' })}${homeTo ? ` – ${new Date(homeTo).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit' })}` : ''}`
                  : '📅'}
              </button>
            </div>
            {showHomeDates && (
              <div className="pc-date-popover">
                <input
                  type="date"
                  className="text-input"
                  value={homeFrom}
                  onChange={(e) => {
                    setHomeFrom(e.target.value)
                    setHomeRangePreset('custom')
                  }}
                  aria-label="From date"
                />
                <span className="cook-sheet-collapse-meta">to</span>
                <input
                  type="date"
                  className="text-input"
                  value={homeTo}
                  onChange={(e) => {
                    setHomeTo(e.target.value)
                    setHomeRangePreset('custom')
                  }}
                  aria-label="To date (optional)"
                />
                <button
                  className="segment-pill"
                  onClick={() => {
                    setHomeFrom('')
                    setHomeTo('')
                    setHomeRangePreset('today')
                    setShowHomeDates(false)
                  }}
                >
                  Clear
                </button>
                <button
                  className="segment-pill segment-pill-active"
                  onClick={() => setShowHomeDates(false)}
                >
                  Done
                </button>
              </div>
            )}
                  </div>
                ) : null
              }
            />

            <div className="pc-home-tiles">
              <div className="pc-home-tile">
                <span className="pc-home-tile-value">{money(overview.range?.sales || 0)}</span>
                <span className="pc-home-tile-label">Total sales</span>
              </div>
              <div className="pc-home-tile">
                <span className="pc-home-tile-value">{overview.range?.orders ?? 0}</span>
                <span className="pc-home-tile-label">Orders</span>
              </div>
              <div className="pc-home-tile">
                <span className="pc-home-tile-value">{overview.range?.meals ?? 0}</span>
                <span className="pc-home-tile-label">Meals</span>
              </div>
              <div className="pc-home-tile">
                <span className="pc-home-tile-value">{money(overview.range?.avgBasket || 0)}</span>
                <span className="pc-home-tile-label">Avg. basket</span>
              </div>
              <button
                className="pc-home-tile pc-home-tile-action"
                onClick={() => {
                  const r = homeRangeDates()
                  setSegment('all')
                  setCustomerDateField('signup')
                  setCustomerDateFrom(r.from)
                  setCustomerDateTo(r.to)
                  setCustomerSingleDate('')
                  setTab('customers')
                }}
              >
                <span className="pc-home-tile-value">{overview.range?.newCustomers ?? 0}</span>
                <span className="pc-home-tile-label">New customers →</span>
              </button>
              <button className="pc-home-tile pc-home-tile-action" onClick={() => setTab('payment-issues')}>
                <span className="pc-home-tile-value">{topAlertsCount}</span>
                <span className="pc-home-tile-label">Failed payments →</span>
              </button>
            </div>

            <div className="stat-grid">
              <button
                className="stat-card-link"
                onClick={() => {
                  setSegment('all')
                  setCustomerDateField('signup')
                  setCustomerDateFrom('')
                  setCustomerDateTo('')
                  setCustomerSingleDate('')
                  setTab('customers')
                }}
              >
                <StatCard label="Total customers →" value={overview.totalCustomers} />
              </button>
              <button
                className="stat-card-link"
                onClick={() => {
                  setSegment('active')
                  setCustomerDateField('signup')
                  setCustomerDateFrom('')
                  setCustomerDateTo('')
                  setCustomerSingleDate('')
                  setTab('customers')
                }}
              >
                <StatCard label="Active subscriptions →" value={overview.activeSubscriptions} />
              </button>
              <StatCard
                label="Avg. customer LTV"
                value={
                  (overview.ltvCustomerCount || 0) >= 3
                    ? money(overview.averageLtv || 0)
                    : 'Not enough data yet'
                }
              />
              <StatCard label="Revenue (7d)" value={money(overview.revenueThisWeek)} accent />
            </div>
          </div>
        )}

        {tab === 'customers' && (
          <section>
            <div className="status-breakdown">
              <button
                className={`status-card ${segment === 'active' ? 'status-card-active' : ''}`}
                onClick={() => setSegment('active')}
              >
                <div className="status-card-label">Subscribed</div>
                <div className="status-card-value">{statusBreakdown.active}</div>
              </button>
              <button
                className={`status-card ${segment === 'cancelled' ? 'status-card-active' : ''}`}
                onClick={() => setSegment('cancelled')}
              >
                <div className="status-card-label">Cancelled</div>
                <div className="status-card-value">{statusBreakdown.cancelled}</div>
              </button>
              <button
                className={`status-card ${segment === 'payg' ? 'status-card-active' : ''}`}
                onClick={() => setSegment('payg')}
              >
                <div className="status-card-label">Pay As You Go</div>
                <div className="status-card-value">{statusBreakdown.payg}</div>
              </button>
              <button
                className={`status-card ${segment === 'email_signups' ? 'status-card-active' : ''}`}
                onClick={() => setSegment('email_signups')}
              >
                <div className="status-card-label">Email sign-ups</div>
                <div className="status-card-value">{marketingLeadsLoaded ? emailSignups.length : '…'}</div>
              </button>
              <button
                className={`status-card ${segment === 'all' ? 'status-card-active' : ''}`}
                onClick={() => setSegment('all')}
              >
                <div className="status-card-label">All customers</div>
                <div className="status-card-value">
                  {marketingLeadsLoaded ? statusBreakdown.total + emailSignups.length : '…'}
                </div>
              </button>
            </div>

            {segment === 'cancelled' && cancellationReasonTally.length > 0 && (
              <div className="box-count-summary" style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
                <span className="box-count-label" style={{ marginBottom: 6 }}>
                  Why people are cancelling:
                </span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
                  {cancellationReasonTally.map(([reason, count]) => (
                    <span className="box-count-item" key={reason}>
                      {reason}: <strong>{count}</strong>
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="toolbar">
              <div className="segment-pills" role="tablist" aria-label="Customer segment">
                {(
                  [
                    ['all', 'All'],
                    ['subscribed', 'Subscribed'],
                    ['skipped_week', 'Skipped this week'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    onClick={() => setSegment(key)}
                    className={`segment-pill ${segment === key ? 'segment-pill-active' : ''}`}
                    role="tab"
                    aria-selected={segment === key}
                  >
                    {label}
                  </button>
                ))}
                <button
                  className={`segment-pill ${
                    customerDateField === 'delivery_day' &&
                    customerSingleDate &&
                    new Date(`${customerSingleDate}T00:00:00`).toLocaleDateString('en-GB', {
                      weekday: 'long',
                    }) === 'Sunday'
                      ? 'segment-pill-active'
                      : ''
                  }`}
                  onClick={() => {
                    setSegment('active')
                    setCustomerDateField('delivery_day')
                    setCustomerSingleDate(nextDateForWeekday('Sunday'))
                  }}
                >
                  Sunday subscribers
                </button>
                <button
                  className={`segment-pill ${
                    customerDateField === 'delivery_day' &&
                    customerSingleDate &&
                    new Date(`${customerSingleDate}T00:00:00`).toLocaleDateString('en-GB', {
                      weekday: 'long',
                    }) === 'Wednesday'
                      ? 'segment-pill-active'
                      : ''
                  }`}
                  onClick={() => {
                    setSegment('active')
                    setCustomerDateField('delivery_day')
                    setCustomerSingleDate(nextDateForWeekday('Wednesday'))
                  }}
                >
                  Wednesday subscribers
                </button>
                <select
                  className="text-input"
                  style={{ width: 'auto' }}
                  aria-label="More segments"
                  value={
                    ['all', 'subscribed', 'skipped_week', 'email_signups'].includes(segment) ? '' : segment
                  }
                  onChange={(e) => e.target.value && setSegment(e.target.value)}
                >
                  <option value="">More…</option>
                  {segmentFilters
                    .filter((f) => f.key !== 'skipped_week')
                    .map((f) => (
                      <option key={f.key} value={f.key}>
                        {f.label}
                      </option>
                    ))}
                </select>
              </div>
              <input
                aria-label="Search customers"
                placeholder="Search name, email, postcode…"
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                className="text-input search-input"
              />
            </div>

            <div className="date-filter-toggle-row">
              <button
                className="date-filter-toggle"
                onClick={() => setShowCustomerDateFilter((v) => !v)}
              >
                {showCustomerDateFilter ? '▾' : '▸'} Filter by date
                {(customerDateFrom || customerDateTo || customerSingleDate) && !showCustomerDateFilter
                  ? ' · active'
                  : ''}
              </button>
            </div>

            {showCustomerDateFilter && (
              <div className="toolbar">
                <label className="field-label" htmlFor="cust-date-field" style={{ marginBottom: 0 }}>
                  Filter by
                </label>
                <select
                  id="cust-date-field"
                  className="text-input search-input"
                  value={customerDateField}
                  onChange={(e) => {
                    setCustomerDateField(e.target.value as typeof customerDateField)
                    setCustomerDateFrom('')
                    setCustomerDateTo('')
                    setCustomerSingleDate('')
                  }}
                >
                  <option value="signup">Signed up date</option>
                  <option value="last_order">Last order date</option>
                  <option value="delivery_day">Delivery day (Wed/Sun match)</option>
                </select>

                {customerDateField === 'delivery_day' ? (
                  <>
                    <label className="field-label" htmlFor="cust-date-single" style={{ marginBottom: 0 }}>
                      On date
                    </label>
                    <input
                      id="cust-date-single"
                      type="date"
                      className="text-input search-input"
                      value={customerSingleDate}
                      onChange={(e) => setCustomerSingleDate(e.target.value)}
                    />
                    {customerSingleDate && (
                      <button className="segment-pill" onClick={() => setCustomerSingleDate('')}>
                        Clear date
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    <label className="field-label" htmlFor="cust-date-from" style={{ marginBottom: 0 }}>
                      from
                    </label>
                    <input
                      id="cust-date-from"
                      type="date"
                      className="text-input search-input"
                      value={customerDateFrom}
                      onChange={(e) => setCustomerDateFrom(e.target.value)}
                    />
                    <label className="field-label" htmlFor="cust-date-to" style={{ marginBottom: 0 }}>
                      to
                    </label>
                    <input
                      id="cust-date-to"
                      type="date"
                      className="text-input search-input"
                      value={customerDateTo}
                      onChange={(e) => setCustomerDateTo(e.target.value)}
                    />
                    {(customerDateFrom || customerDateTo) && (
                      <button
                        className="segment-pill"
                        onClick={() => {
                          setCustomerDateFrom('')
                          setCustomerDateTo('')
                        }}
                      >
                        Clear dates
                      </button>
                    )}
                  </>
                )}
              </div>
            )}

            <div className="result-count">
              {segment === 'email_signups'
                ? (() => {
                    const ukDay = (d: string | number) =>
                      new Date(d).toLocaleDateString('en-GB', { timeZone: 'Europe/London' })
                    const popup = filteredSignups.filter((l) => l.source === 'welcome_popup')
                    const today = popup.filter((l) => l.created_at && ukDay(l.created_at) === ukDay(Date.now())).length
                    return `${filteredSignups.length} email sign-ups · ${popup.length} from the website popup (${today} today)`
                  })()
                : `${filteredCustomers.length + filteredSignups.length} customers`}
            </div>

            {loading ? (
              <div className="empty-panel">Loading…</div>
            ) : filteredCustomers.length + filteredSignups.length === 0 ? (
              <div className="empty-panel">No customers match this filter.</div>
            ) : (
              <div className="table-wrap">
                <div className="pc-order-list">
                  {customerRows.slice(0, customerRowsShown).map((row) => {
                    if (row.signup) {
                      const l = row.signup
                      return (
                        <div key={l.id} className="pc-order-card" style={{ cursor: 'default' }}>
                          <div className="pc-order-card-top">
                            <span className="avatar">
                              {l.full_name ? initials(l.full_name) : (l.email || '?').slice(0, 2).toUpperCase()}
                            </span>
                            <div style={{ flex: 1 }}>
                              <div className="pc-order-card-name">{l.full_name || l.email}</div>
                              {l.full_name && <div className="pc-modal-summary-item-meta">{l.email}</div>}
                            </div>
                          </div>
                          <div className="pc-order-card-meta">
                            <span className="pill pill-muted">Email sign-up</span>
                            <span>
                              {l.source === 'welcome_popup'
                                ? `Website popup${
                                    l.created_at
                                      ? ` · ${new Date(l.created_at).toLocaleString('en-GB', {
                                          timeZone: 'Europe/London',
                                          day: 'numeric',
                                          month: 'short',
                                          hour: '2-digit',
                                          minute: '2-digit',
                                        })}`
                                      : ''
                                  }`
                                : 'Shopify list'}
                            </span>
                          </div>
                        </div>
                      )
                    }
                    const c = row.customer!
                    return (
                    <div
                      key={c.id}
                      className="pc-order-card"
                      onClick={() => openCustomerDetail(c)}
                    >
                      <div className="pc-order-card-top">
                        <span className="avatar">{initials(c.full_name)}</span>
                        <div style={{ flex: 1 }}>
                          <div className="pc-order-card-name">{c.full_name || '—'}</div>
                          <div className="pc-modal-summary-item-meta">{c.email || '—'}</div>
                        </div>
                      </div>
                      <div className="pc-order-card-meta">
                        <StatusBadge status={c.effectiveStatus ?? c.subscription_status} />
                        {(c.effectiveStatus ?? c.subscription_status) === 'cancelled' &&
                          c.subscription_cancelled_at && (
                            <span>
                              Cancelled{' '}
                              {new Date(c.subscription_cancelled_at).toLocaleDateString('en-GB', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </span>
                          )}
                        {(c.effectiveStatus ?? c.subscription_status) === 'cancelled' &&
                          c.cancellation_reason && (
                            <span className="pill pill-muted">{c.cancellation_reason}</span>
                          )}
                        {c.skip_next_order &&
                          (c.effectiveStatus ?? c.subscription_status) === 'active' && (
                            <span
                              className="pill pill-warn"
                              title="They've skipped their next order — no auto-fill at this week's cutoff"
                            >
                              Skipping next
                            </span>
                          )}
                      </div>
                    </div>
                    )
                  })}
                </div>
                {customerRows.length > customerRowsShown && (
                  <button
                    className="segment-pill"
                    style={{ display: 'block', margin: '16px auto' }}
                    onClick={() => setCustomerRowsShown((n) => n + 200)}
                  >
                    Show more ({customerRows.length - customerRowsShown} left)
                  </button>
                )}
              </div>
            )}
          </section>
        )}

        {tab === 'orders' && (
          <section>
            <div className="orders-header-row">
              <div className="location-toggle" role="tablist" aria-label="Location filter">
                <button
                  className={`segment-pill ${locationFilter === 'all' ? 'segment-pill-active' : ''}`}
                  onClick={() => setLocationFilter('all')}
                >
                  All areas ({deliverableOrders.length})
                </button>
                <button
                  className={`segment-pill ${locationFilter === 'st' ? 'segment-pill-active' : ''}`}
                  onClick={() => setLocationFilter('st')}
                >
                  Stoke-on-Trent ({stokeOrderCount})
                </button>
                <button
                  className={`segment-pill ${locationFilter === 'outside' ? 'segment-pill-active' : ''}`}
                  onClick={() => setLocationFilter('outside')}
                >
                  Outside Stoke ({deliverableOrders.length - stokeOrderCount})
                </button>
              </div>
              <button
                className="btn-primary"
                onClick={() => {
                  setShowAddOrder((v) => !v)
                  if (!showAddOrder && emailWindowOptions.length === 0) {
                    loadEmailWindowOptions()
                  }
                }}
              >
                {showAddOrder ? 'Cancel' : '+ Add order manually'}
              </button>
            </div>


            {showAddOrder && (
              <form className="add-order-panel" onSubmit={submitManualOrder}>
                <div className="form-grid">
                  <div>
                    <label className="field-label" htmlFor="ao-name">
                      Customer name *
                    </label>
                    <input
                      id="ao-name"
                      required
                      className="text-input"
                      value={addOrderForm.customerName}
                      onChange={(e) =>
                        setAddOrderForm((f) => ({ ...f, customerName: e.target.value }))
                      }
                    />
                  </div>
                  <div>
                    <label className="field-label" htmlFor="ao-email">
                      Email
                    </label>
                    <input
                      id="ao-email"
                      type="email"
                      className="text-input"
                      value={addOrderForm.customerEmail}
                      onChange={(e) =>
                        setAddOrderForm((f) => ({ ...f, customerEmail: e.target.value }))
                      }
                    />
                  </div>
                  <div>
                    <label className="field-label" htmlFor="ao-phone">
                      Phone
                    </label>
                    <input
                      id="ao-phone"
                      className="text-input"
                      value={addOrderForm.phone}
                      onChange={(e) => setAddOrderForm((f) => ({ ...f, phone: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label className="field-label" htmlFor="ao-house-number">
                      House number
                    </label>
                    <input
                      id="ao-house-number"
                      className="text-input"
                      value={addOrderForm.houseNumber}
                      onChange={(e) =>
                        setAddOrderForm((f) => ({ ...f, houseNumber: e.target.value }))
                      }
                    />
                  </div>
                  <div>
                    <label className="field-label" htmlFor="ao-street">
                      Street
                    </label>
                    <input
                      id="ao-street"
                      className="text-input"
                      value={addOrderForm.street}
                      onChange={(e) => setAddOrderForm((f) => ({ ...f, street: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label className="field-label" htmlFor="ao-postcode">
                      Postcode
                    </label>
                    <input
                      id="ao-postcode"
                      className="text-input"
                      value={addOrderForm.postcode}
                      onChange={(e) =>
                        setAddOrderForm((f) => ({ ...f, postcode: e.target.value }))
                      }
                    />
                  </div>
                  <div>
                    <label className="field-label" htmlFor="ao-window">
                      Delivery window
                    </label>
                    <select
                      id="ao-window"
                      className="text-input"
                      value={addOrderForm.windowId}
                      onChange={(e) => {
                        const windowId = e.target.value
                        setAddOrderForm((f) => ({ ...f, windowId }))
                        loadAddOrderMenuItems(windowId)
                      }}
                    >
                      <option value="">Select the actual delivery date…</option>
                      {emailWindowOptions.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.delivery_day} — {new Date(w.week_start_date).toLocaleDateString('en-GB')}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="field-label" htmlFor="ao-total">
                      Total amount (£) *
                    </label>
                    <input
                      id="ao-total"
                      type="number"
                      step="0.01"
                      required
                      className="text-input"
                      value={addOrderForm.totalAmount}
                      onChange={(e) =>
                        setAddOrderForm((f) => ({ ...f, totalAmount: e.target.value }))
                      }
                    />
                  </div>
                </div>

                <label className="field-label" htmlFor="ao-delivery-instructions">
                  Delivery instructions (optional)
                </label>
                <input
                  id="ao-delivery-instructions"
                  className="text-input"
                  style={{ marginBottom: 12 }}
                  value={addOrderForm.deliveryInstructions}
                  onChange={(e) =>
                    setAddOrderForm((f) => ({ ...f, deliveryInstructions: e.target.value }))
                  }
                />

                <label className="field-label">
                  Items — pick from the actual menu for this delivery
                </label>
                {!addOrderForm.windowId && (
                  <p className="map-intro">Pick a delivery window above to see its real menu.</p>
                )}
                {addOrderMenuLoading && <p className="map-intro">Loading menu…</p>}
                {addOrderMenuItems.length > 0 && (
                  <div className="add-order-menu-picker">
                    {addOrderMenuItems.map((item) => (
                      <div key={item.name} className="add-order-menu-row">
                        <span className="add-order-menu-name">{item.name}</span>
                        <input
                          type="number"
                          min={0}
                          className="text-input add-order-menu-qty"
                          value={addOrderQuantities[item.name] || ''}
                          placeholder="0"
                          onChange={(e) =>
                            setAddOrderQuantities((q) => ({
                              ...q,
                              [item.name]: Number(e.target.value) || 0,
                            }))
                          }
                        />
                      </div>
                    ))}
                  </div>
                )}

                {addOrderError && <p className="error-text">{addOrderError}</p>}

                <button
                  type="submit"
                  className="btn-primary"
                  disabled={addOrderStatus === 'saving'}
                >
                  {addOrderStatus === 'saving' ? 'Saving…' : 'Save order'}
                </button>

                <div className="ao-repeat-section">
                  <label className="pc-repeat-checkbox">
                    <input
                      type="checkbox"
                      checked={repeatWeekly}
                      onChange={(e) => setRepeatWeekly(e.target.checked)}
                    />
                    Repeat this order weekly (using the customer name, email, postcode and
                    items above)
                  </label>

                  {repeatWeekly && (
                    <div className="ao-repeat-controls">
                      <div>
                        <label className="field-label">Delivery day</label>
                        <select
                          className="text-input"
                          value={repeatDeliveryDay}
                          onChange={(e) => setRepeatDeliveryDay(e.target.value as any)}
                        >
                          <option value="Wednesday">Wednesday</option>
                          <option value="Sunday">Sunday</option>
                        </select>
                      </div>
                      <div>
                        <label className="field-label">How should each week work?</label>
                        <select
                          className="text-input"
                          value={repeatMode}
                          onChange={(e) => setRepeatMode(e.target.value as any)}
                        >
                          <option value="manual">
                            I'll handle payment myself — just create the order each week
                          </option>
                          <option value="auto_charge">
                            Auto-charge their saved card each week
                          </option>
                          <option value="send_link">
                            Send them a link each week to choose their own meals
                          </option>
                        </select>
                      </div>
                      {repeatMode === 'auto_charge' && (
                        <p className="map-intro">
                          Only works if this email matches an existing customer with a saved
                          card — otherwise it'll tell you there's nothing to charge.
                        </p>
                      )}
                      <button
                        type="button"
                        className="btn-primary"
                        onClick={setupRecurringOrder}
                        disabled={repeatStatus === 'saving'}
                      >
                        {repeatStatus === 'saving'
                          ? 'Saving…'
                          : editingRecurringOrderId
                            ? 'Save changes'
                            : 'Set up recurring order'}
                      </button>
                      {editingRecurringOrderId && (
                        <button
                          type="button"
                          className="segment-pill"
                          style={{ marginLeft: 8 }}
                          onClick={cancelEditRecurringOrder}
                        >
                          Cancel edit
                        </button>
                      )}
                      {repeatStatus === 'done' && (
                        <p className="map-intro">
                          {lastRecurringSaveWasEdit
                            ? "Saved — this'll show up on their next weekly run."
                            : 'Set up — this\'ll kick in from the next weekly run onward. Use "Save order" above too if you need this week\'s order placed right now.'}
                        </p>
                      )}
                      {repeatStatus === 'error' && repeatError && (
                        <p className="error-text">{repeatError}</p>
                      )}
                    </div>
                  )}
                </div>
              </form>
            )}

            <CashLinksPanel />

            <div className="date-filter-toggle-row">
              <button
                className="date-filter-toggle"
                onClick={() => {
                  setShowRecurringOrdersList((v) => !v)
                  if (redoWindows.length === 0) {
                    fetch('/api/admin/redo-order', { cache: 'no-store' })
                      .then((r) => r.json())
                      .then((d) => setRedoWindows(d.windows || []))
                      .catch(() => {})
                  }
                }}
              >
                {showRecurringOrdersList ? '▾' : '▸'} Recurring manual orders (
                {recurringOrdersList.filter((r) => r.active).length} active)
              </button>
            </div>

            {showRecurringOrdersList && fillManualStatus && (
              <p className="map-intro">{fillManualStatus}</p>
            )}

            {showRecurringOrdersList && (
              <div className="insights-block">
                {recurringOrdersList.length === 0 ? (
                  <div className="empty-panel">No recurring manual orders set up yet.</div>
                ) : (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Customer</th>
                          <th>Day</th>
                          <th>Total</th>
                          <th>Mode</th>
                          <th>Status</th>
                          <th></th>
                        </tr>
                      </thead>
                      <tbody>
                        {recurringOrdersList.map((r) => (
                          <tr key={r.id}>
                            <td>
                              {r.customer_name || '—'}
                              {r.email && <div className="customer-email">{r.email}</div>}
                            </td>
                            <td>{r.delivery_day}</td>
                            <td className="num">{money(r.total_amount)}</td>
                            <td className="capitalize">{r.repeat_mode.replace('_', ' ')}</td>
                            <td>
                              {r.active ? (
                                <span className="pill pill-active">Active</span>
                              ) : (
                                <span className="pill pill-muted">Paused</span>
                              )}
                            </td>
                            <td>
                              <div className="pc-modal-inline-row">
                                <select
                                  className="text-input"
                                  aria-label={`Delivery date for ${r.customer_name || 'customer'}`}
                                  value={redoWindowId}
                                  onChange={(e) => setRedoWindowId(e.target.value)}
                                >
                                  <option value="">Delivery date…</option>
                                  {redoWindows.map((w) => (
                                    <option key={w.id} value={w.id}>
                                      {w.delivery_day}{' '}
                                      {new Date(w.week_start_date).toLocaleDateString('en-GB')}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  className="btn-primary"
                                  disabled={fillManualBusyId === r.id}
                                  onClick={() => fillManualOrder(r.id, redoWindowId)}
                                >
                                  {fillManualBusyId === r.id ? 'Adding…' : 'Add order'}
                                </button>
                                <button
                                  className="segment-pill"
                                  onClick={() => startEditRecurringOrder(r)}
                                >
                                  Edit
                                </button>
                                <button
                                  className="segment-pill"
                                  onClick={() => toggleRecurringOrderActive(r.id, !r.active)}
                                >
                                  {r.active ? 'Pause' : 'Resume'}
                                </button>
                                <button
                                  className="segment-pill"
                                  onClick={() => deleteRecurringOrder(r)}
                                >
                                  Delete
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            <div className="toolbar">
              <button
                className={`segment-pill ${ordersView === 'orders' ? 'segment-pill-active' : ''}`}
                onClick={() => setOrdersView('orders')}
              >
                Orders
              </button>
              <button
                className={`segment-pill ${ordersView === 'skipped' ? 'segment-pill-active' : ''}`}
                onClick={() => setOrdersView('skipped')}
              >
                Skipped{skippedCount ? ` (${skippedCount})` : ''}
              </button>
            </div>

            <div className="toolbar" style={{ position: 'relative' }}>
              <input
                aria-label="Search orders"
                placeholder="Search name, email, postcode…"
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                className="text-input search-input"
              />
              <button
                className={`segment-pill ${printLabelsFrom || printLabelsTo ? 'segment-pill-active' : ''}`}
                aria-label="Filter orders by delivery date"
                onClick={() => setShowOrdersDates((v) => !v)}
              >
                {printLabelsFrom
                  ? `📅 ${new Date(printLabelsFrom).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit' })}${printLabelsTo ? ` – ${new Date(printLabelsTo).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit' })}` : ''}`
                  : '📅'}
              </button>
              {showOrdersDates && (
                <div className="pc-date-popover">
                  {printLabelsWindowOptions.map((t) => {
                    const iso = t.week ? t.week.split('/').reverse().join('-') : ''
                    return (
                      <button
                        key={t.key}
                        className={`segment-pill ${printLabelsFrom === iso && !printLabelsTo ? 'segment-pill-active' : ''}`}
                        onClick={() => {
                          setPrintLabelsFrom(iso)
                          setPrintLabelsTo('')
                          setShowOrdersDates(false)
                        }}
                      >
                        {t.day} {t.week || ''} ({t.count})
                      </button>
                    )
                  })}
                  <input
                    type="date"
                    className="text-input"
                    value={printLabelsFrom}
                    onChange={(e) => setPrintLabelsFrom(e.target.value)}
                    aria-label="Delivery date (or start of range)"
                  />
                  <span className="cook-sheet-collapse-meta">to</span>
                  <input
                    type="date"
                    className="text-input"
                    value={printLabelsTo}
                    onChange={(e) => setPrintLabelsTo(e.target.value)}
                    aria-label="End of range (optional)"
                  />
                  <button
                    className="segment-pill"
                    onClick={() => {
                      setPrintLabelsFrom('')
                      setPrintLabelsTo('')
                      setShowOrdersDates(false)
                    }}
                  >
                    All dates
                  </button>
                  <button
                    className="segment-pill segment-pill-active"
                    onClick={() => setShowOrdersDates(false)}
                  >
                    Done
                  </button>
                </div>
              )}
            </div>

            <div className="segment-pills" role="tablist" aria-label="Order state">
              {(
                [
                  ['all', 'All'],
                  ['live', 'Orders'],
                  ['skipped', 'Skipped'],
                  ['cancelled', 'Cancelled'],
                  ['cash', 'Cash'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  role="tab"
                  aria-selected={orderStateFilter === key}
                  className={`segment-pill ${orderStateFilter === key ? 'segment-pill-active' : ''}`}
                  onClick={() => setOrderStateFilter(key)}
                >
                  {label} ({printLabelsOrders.filter((o) => matchesOrderState(o, key)).length})
                </button>
              ))}
            </div>

            {(() => {
              const cashOrders = locationScopedOrders.filter((o) => o.cash_order)
              if (!cashOrders.length) return null
              const total = cashOrders.reduce((s, o) => s + (o.total_amount || 0), 0)
              const collected = cashOrders
                .filter((o) => o.cash_collected)
                .reduce((s, o) => s + (o.total_amount || 0), 0)
              return (
                <div className="pc-cash-summary">
                  <span>💷 Cash orders: {cashOrders.length}</span>
                  <span>Total {money(total)}</span>
                  <span>Collected {money(collected)}</span>
                  <span className="pc-cash-outstanding">Outstanding {money(total - collected)}</span>
                </div>
              )
            })()}

            <div className="result-count">
              {locationScopedOrders.length.toLocaleString('en-GB')} orders
              {olderOrdersStatus === 'loading' && ' · loading older orders…'}
              {olderOrdersStatus === 'error' && (
                <>
                  {' '}
                  · older orders didn&apos;t load{' '}
                  <button className="segment-pill" onClick={() => loadOrders()}>
                    Try again
                  </button>
                </>
              )}
            </div>

            {loading ? (
              <div className="empty-panel">Loading…</div>
            ) : locationScopedOrders.length === 0 ? (
              <div className="empty-panel">No orders match this search.</div>
            ) : (
              <div className="table-wrap">
                {selectedOrderIds.length > 0 && (
                  <div className="pc-bulk-bar">
                    <span className="pc-bulk-count">
                      {selectedOrderIds.length} selected
                    </span>
                    <button
                      className="btn-primary"
                      disabled={bulkStatus === 'working'}
                      onClick={() => bulkPatch('set_fulfilled', { value: true }, 'Marked fulfilled')}
                    >
                      ✓ Mark fulfilled
                    </button>
                    <button
                      className="segment-pill"
                      disabled={bulkStatus === 'working'}
                      onClick={() =>
                        bulkPatch('set_fulfilled', { value: false }, 'Marked unfulfilled')
                      }
                    >
                      Mark unfulfilled
                    </button>
                    {selectedOrders.some((o) => o.cash_order && !o.cash_collected) && (
                      <button
                        className="btn-primary"
                        disabled={bulkStatus === 'working'}
                        onClick={() => bulkCollectCash()}
                      >
                        💷 Collect cash
                      </button>
                    )}
                    <button
                      className="segment-pill"
                      disabled={bulkStatus === 'working'}
                      onClick={bulkPrintPackingSlips}
                    >
                      🧾 Print packing slips
                    </button>
                    <button
                      className="segment-pill"
                      disabled={bulkStatus === 'working'}
                      onClick={() => bulkSendEmail('confirmation')}
                    >
                      ✉ Confirmation email
                    </button>
                    <button
                      className="segment-pill"
                      disabled={bulkStatus === 'working'}
                      onClick={() => bulkSendEmail('fulfilled')}
                    >
                      ✉ Fulfilled email
                    </button>
                    <button
                      className="segment-pill"
                      disabled={bulkStatus === 'working'}
                      onClick={() => {
                        if (
                          window.confirm(
                            `Cancel ${selectedOrderIds.length} selected order${selectedOrderIds.length === 1 ? '' : 's'}? They stay on record but drop out of cook sheets and labels.`
                          )
                        )
                          bulkPatch('set_cancelled', { value: true }, 'Cancelled')
                      }}
                    >
                      Cancel orders
                    </button>
                    <button
                      className="segment-pill"
                      onClick={() => {
                        setSelectedOrderIds([])
                        setBulkMessage(null)
                      }}
                    >
                      Clear
                    </button>
                    {bulkStatus === 'working' && (
                      <span className="pc-bulk-count">Working…</span>
                    )}
                    {bulkMessage && <span className="pc-bulk-msg">{bulkMessage}</span>}
                  </div>
                )}
                <div className="pc-order-list">
                  <div className="pc-order-list-header">
                    <input
                      type="checkbox"
                      aria-label="Select all orders shown"
                      checked={
                        visibleOrders.length > 0 &&
                        visibleOrders.every((o) => selectedOrderIds.includes(o.id))
                      }
                      onChange={(e) =>
                        setSelectedOrderIds(
                          e.target.checked ? visibleOrders.map((o) => o.id) : []
                        )
                      }
                    />
                    <span>Select all</span>
                  </div>
                  {visibleOrders.map((o) => (
                    <div
                      key={o.id}
                      className={`pc-order-card ${selectedOrderIds.includes(o.id) ? 'pc-order-card-selected' : ''}`}
                      style={o.cash_order && !o.cancelled ? { borderLeft: `4px solid ${o.cash_collected ? '#cdb8ec' : '#6b3fb5'}` } : undefined}
                      onClick={() => openOrderDetail(o.id)}
                    >
                      <div className="pc-order-card-top">
                        <input
                          type="checkbox"
                          aria-label={`Select order for ${o.customer_name || 'customer'}`}
                          checked={selectedOrderIds.includes(o.id)}
                          onChange={() => toggleOrderSelected(o.id)}
                          onClick={(e) => e.stopPropagation()}
                        />
                        <div className="pc-order-card-name">{o.customer_name || 'Guest'}</div>
                        {o.address_issue && (
                          <span
                            title={`${o.address_issue}: contact the customer`}
                            aria-label={o.address_issue}
                            style={{ background: '#d92d20', color: '#fff', borderRadius: '50%', width: 22, height: 22, minWidth: 22, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: 14, lineHeight: 1 }}
                          >
                            !
                          </span>
                        )}
                        <button
                          className="segment-pill"
                          onClick={(e) => {
                            e.stopPropagation()
                            isStokeOrder(o) ? printSingleStokePackingLabel(o) : printSingleShippingLabel(o)
                          }}
                          title={
                            o.label_printed_at
                              ? `Already printed ${new Date(o.label_printed_at).toLocaleString('en-GB')}`
                              : undefined
                          }
                        >
                          {o.label_printed_at ? '✓ Reprint' : 'Print'}
                        </button>
                      </div>
                      <div className="pc-order-card-meta">
                        <span
                          className={`pill ${o.cancelled ? 'pill-danger' : 'pill-muted'}`}
                          style={
                            o.cancelled
                              ? undefined
                              : o.cash_order
                                ? cashPillStyle(!!o.cash_collected)
                                : o.is_winback
                                  ? winbackPillStyle
                                  : orderTypePillStyle(o.status)
                          }
                        >
                          {o.cancelled
                            ? `Cancelled — was ${statusLabels[o.status] || o.status}`
                            : o.cash_order
                              ? o.cash_collected
                                ? `Cash — collected ${money(o.total_amount)}`
                                : `Cash — owes ${money(o.total_amount)}`
                              : o.is_winback
                                ? `Win-back — ${statusLabels[o.status] || o.status}`
                                : statusLabels[o.status] || o.status}
                        </span>
                        <span>{o.delivery_day ? dayNameOf(o.delivery_day) : '—'}</span>
                        <span>
                          {o.menu_windows?.week_start_date
                            ? `w/c ${new Date(o.menu_windows.week_start_date).toLocaleDateString('en-GB')}`
                            : '—'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
                {locationScopedOrders.length > ordersShown && (
                  <button
                    className="segment-pill"
                    style={{ display: 'block', margin: '16px auto' }}
                    onClick={() => setOrdersShown((n) => n + 200)}
                  >
                    Show more ({(locationScopedOrders.length - ordersShown).toLocaleString('en-GB')} left)
                  </button>
                )}

              </div>
            )}
          </section>
        )}

        {tab === 'cook-sheet' && (
          <section>
              <>
                <div className="toolbar" style={{ position: 'relative', marginBottom: 12 }}>
                  <button
                    className={`segment-pill ${cookSheetPickedDate ? 'segment-pill-active' : ''}`}
                    aria-label="Choose a specific cook sheet date"
                    onClick={() => setShowCookSheetDatePicker((v) => !v)}
                  >
                    {cookSheetPickedDate
                      ? `📅 ${new Date(cookSheetPickedDate).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit' })}`
                      : '📅'}
                  </button>
                  {showCookSheetDatePicker && (
                    <div className="pc-date-popover">
                      <input
                        type="date"
                        className="text-input"
                        value={cookSheetPickedDate}
                        onChange={(e) => {
                          const picked = e.target.value
                          setCookSheetPickedDate(picked)
                          const match = orderTally.find((t) => (t.weekRaw || '').slice(0, 10) === picked)
                          if (match) {
                            setExpandedTallyKey(match.key)
                          }
                          setShowCookSheetDatePicker(false)
                        }}
                        aria-label="Cook sheet delivery date"
                      />
                    </div>
                  )}
                </div>

                {visibleOrderTally.length > 0 && (
                  <div className="tally-row">
                    {visibleOrderTally.map((t) => (
                      <button
                        key={t.key}
                        className={`tally-chip ${expandedTallyKey === t.key ? 'tally-chip-active' : ''}`}
                        onClick={() =>
                          setExpandedTallyKey((prev) => (prev === t.key ? null : t.key))
                        }
                      >
                        <div className="tally-day">
                          {t.day}
                          {t.week ? ` — w/c ${t.week}` : ''}
                        </div>
                        <div className="tally-meta">
                          {t.count} order{t.count !== 1 ? 's' : ''} · {money(t.total)}
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                {expandedTallyKey && cookSheetDisplay.length > 0 && (() => {
                  const t = orderTally.find((x) => x.key === expandedTallyKey)
                  const label = `${t?.day || ''}${t?.week ? ` (w/c ${t.week})` : ''}${
                    cookSheetRegionLabel ? ` — ${cookSheetRegionLabel}` : ''
                  }`
                  return (
                    <CookSheetBreakdown
                      tally={cookSheetDisplay}
                      dateLabel={label}
                      dateKey={`${(t?.day || 'day').toLowerCase()}-${(t?.week || '').replace(/\//g, '-')}${
                        cookSheetRegion !== 'all' ? `-${cookSheetRegion}` : ''
                      }`}
                    />
                  )
                })()}

                {expandedTallyKey && (
                  <div className="box-count-summary">
                    <span className="box-count-label">Nationwide boxes needed:</span>
                    <span className="box-count-item">Small (≤6): <strong>{boxCountsForKey.small}</strong></span>
                    <span className="box-count-item">Medium (7–8): <strong>{boxCountsForKey.medium}</strong></span>
                    <span className="box-count-item">Large (9+): <strong>{boxCountsForKey.large}</strong></span>
                  </div>
                )}

                {expandedTallyKey && (
                  <div className="cook-sheet-panel">
                    <div className="cook-sheet-header-row">
                      <button
                        type="button"
                        className="cook-sheet-collapse-toggle"
                        onClick={() => setShowCookSheetList((v) => !v)}
                      >
                        <span className="cook-sheet-title">
                          {showCookSheetList ? '▾' : '▸'} Cook sheet —{' '}
                          {orderTally.find((t) => t.key === expandedTallyKey)?.day}
                          {orderTally.find((t) => t.key === expandedTallyKey)?.week
                            ? ` (w/c ${orderTally.find((t) => t.key === expandedTallyKey)?.week})`
                            : ''}
                          {cookSheetRegionLabel ? ` — ${cookSheetRegionLabel}` : ''}
                        </span>
                        <span className="cook-sheet-collapse-meta">
                          {cookSheetDisplay.reduce((s, d) => s + d.qty, 0)} items
                        </span>
                      </button>
                      {showCookSheetList && cookSheetForKey.length > 0 && (
                        <div className="cook-sheet-actions">
                          <button
                            className={`segment-pill ${cookSheetRegion === 'all' ? 'segment-pill-active' : ''}`}
                            onClick={() => setCookSheetRegion('all')}
                          >
                            All
                          </button>
                          <button
                            className={`segment-pill ${cookSheetRegion === 'stoke' ? 'segment-pill-active' : ''}`}
                            onClick={() => setCookSheetRegion('stoke')}
                          >
                            Stoke-on-Trent
                          </button>
                          <button
                            className={`segment-pill ${cookSheetRegion === 'nationwide' ? 'segment-pill-active' : ''}`}
                            onClick={() => setCookSheetRegion('nationwide')}
                          >
                            Nationwide
                          </button>
                          <button className="segment-pill" onClick={copyCookSheet}>
                            {cookSheetCopied ? 'Copied!' : 'Copy'}
                          </button>
                          <button className="segment-pill" onClick={downloadCookSheet}>
                            Download
                          </button>
                        </div>
                      )}
                    </div>
                    {showCookSheetList &&
                      (cookSheetDisplay.length === 0 ? (
                        <p className="cook-sheet-empty">
                          {cookSheetForKey.length === 0
                            ? 'No item data for this window.'
                            : `No ${cookSheetRegion === 'stoke' ? 'Stoke-on-Trent' : 'nationwide'} items for this window.`}
                        </p>
                      ) : (
                        <>
                          <ul className="cook-sheet-list">
                            {cookSheetDisplay.map((d, i) => (
                              <li key={d.name} className={i % 2 === 1 ? 'cook-sheet-row-alt' : ''}>
                                <span className="cook-sheet-qty">{d.qty}×</span>
                                <span className="cook-sheet-name">{d.name}</span>
                                {cookSheetRegion === 'all' && (
                                  <span className="cook-sheet-split">
                                    <span className="cook-sheet-split-stoke">ST {d.stokeQty}</span>
                                    <span className="cook-sheet-split-nat">Nat {d.outQty}</span>
                                  </span>
                                )}
                              </li>
                            ))}
                          </ul>
                          <div className="cook-sheet-total-row">
                            <span>Total items</span>
                            <span className="cook-sheet-total-qty">
                              {cookSheetDisplay.reduce((s, d) => s + d.qty, 0)}
                              {cookSheetRegion === 'all' && (
                                <span className="cook-sheet-total-split">
                                  {' '}(Stoke {cookSheetForKey.reduce((s, d) => s + d.stokeQty, 0)} ·
                                  Nationwide {cookSheetForKey.reduce((s, d) => s + d.outQty, 0)})
                                </span>
                              )}
                            </span>
                          </div>
                        </>
                      ))}
                  </div>
                )}


              </>
          </section>
        )}

        {tab === 'customers' && (
          <div className="date-filter-toggle-row" style={{ marginTop: 14 }}>
            <button
              className="date-filter-toggle"
              onClick={() => setShowEmailMarketing((v) => !v)}
            >
              {showEmailMarketing ? '▾' : '▸'} Email marketing lists
            </button>
            <button
              className="date-filter-toggle"
              onClick={() => setShowShopifyImport((v) => !v)}
            >
              {showShopifyImport ? '▾' : '▸'} Import customers (Shopify)
            </button>
          </div>
        )}

        {tab === 'customers' && showEmailMarketing && (
          <section>
              <div className="insights-block">
                <p className="map-intro">
                  One-click copy — pastes as a comma-separated list ready for your email tool.
                  Only includes customers who ticked "Keep me updated" at signup.
                </p>
                <div className="email-lists-grid">
                  {emailLists.map((list) => (
                    <div
                      key={list.key}
                      className={`email-list-card ${list.key === 'all_subscribed' ? 'email-list-card-featured' : ''}`}
                    >
                      <div className="email-list-header">
                        <span className="email-list-label">{list.label}</span>
                        <span className="email-list-count">{list.customers.length}</span>
                      </div>
                      <button
                        className="btn-primary"
                        disabled={list.customers.length === 0}
                        onClick={() =>
                          copyEmailList(
                            list.key,
                            list.customers.map((c) => c.email).filter(Boolean) as string[]
                          )
                        }
                      >
                        {copiedListKey === list.key ? 'Copied!' : 'Copy emails'}
                      </button>
                    </div>
                  ))}

                  <div className="email-list-card">
                    <div className="email-list-header">
                      <span className="email-list-label">Ordered for a specific delivery</span>
                    </div>
                    <select
                      className="text-input"
                      style={{ width: '100%', marginBottom: 8 }}
                      value={selectedEmailWindowId}
                      onChange={(e) => setSelectedEmailWindowId(e.target.value)}
                    >
                      <option value="">Select a delivery date…</option>
                      {emailWindowOptions.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.delivery_day} {new Date(w.week_start_date).toLocaleDateString('en-GB')}
                        </option>
                      ))}
                    </select>
                    <button
                      className="btn-primary"
                      disabled={!selectedEmailWindowId || emailWindowCopyStatus === 'loading'}
                      onClick={() => copyEmailsForWindow(selectedEmailWindowId)}
                    >
                      {emailWindowCopyStatus === 'loading'
                        ? 'Loading…'
                        : emailWindowCopyStatus === 'copied'
                        ? 'Copied!'
                        : 'Copy emails'}
                    </button>
                    {emailWindowCopyCount !== null && emailWindowCopyStatus === 'copied' && (
                      <p className="map-intro" style={{ marginTop: 6 }}>
                        {emailWindowCopyCount} email{emailWindowCopyCount === 1 ? '' : 's'} copied.
                      </p>
                    )}
                    <button
                      className="segment-pill"
                      style={{ marginTop: 8 }}
                      disabled={!selectedEmailWindowId}
                      onClick={() => {
                        const url = `${window.location.origin}/late-order?window=${selectedEmailWindowId}`
                        navigator.clipboard.writeText(url)
                        setLateOrderLinkCopied(true)
                        setTimeout(() => setLateOrderLinkCopied(false), 2000)
                      }}
                    >
                      {lateOrderLinkCopied ? 'Copied!' : 'Copy late-order link (for this delivery)'}
                    </button>
                  </div>
                </div>
              </div>
          </section>
        )}

        {tab === 'customers' && showShopifyImport && (
          <section>
              <div className="insights-block">
                <p className="map-intro">
                  Upload your Shopify customer export (CSV). Only rows with "Accepts Email
                  Marketing" set to yes are imported. Anyone matching an existing customer's
                  email just has their marketing consent filled in (never overwriting a choice
                  they've already made on this site) — everyone else is stored as an email lead,
                  separate from real ordering customers.
                </p>
                <input
                  type="file"
                  accept=".csv"
                  disabled={importStatus === 'parsing' || importStatus === 'importing'}
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) handleShopifyCsvImport(file)
                  }}
                />
                {importStatus === 'parsing' && (
                  <p className="map-intro" style={{ marginTop: 10 }}>
                    Reading file…
                  </p>
                )}
                {importStatus === 'importing' && (
                  <p className="map-intro" style={{ marginTop: 10 }}>
                    Importing {importProgress.done} / {importProgress.total}…
                  </p>
                )}
                {importStatus === 'error' && importError && (
                  <p className="error-text">{importError}</p>
                )}
                {importStatus === 'done' && importSummary && (
                  <div className="alerts-grid" style={{ marginTop: 14 }}>
                    <div className="alert-card">
                      <div className="alert-card-value">{importSummary.consentedRows}</div>
                      <div className="alert-card-label">Opted-in rows found</div>
                    </div>
                    <div className="alert-card">
                      <div className="alert-card-value">
                        {importSummary.updatedExistingCustomers}
                      </div>
                      <div className="alert-card-label">Existing customers updated</div>
                    </div>
                    <div className="alert-card">
                      <div className="alert-card-value">{importSummary.createdLeads}</div>
                      <div className="alert-card-label">New email leads created</div>
                    </div>
                    <div className="alert-card alert-card-muted">
                      <div className="alert-card-value">
                        {importSummary.skippedExplicitChoice}
                      </div>
                      <div className="alert-card-label">
                        Skipped (already had an explicit choice on this site)
                      </div>
                    </div>
                  </div>
                )}

                <div className="ao-repeat-section">
                  <label className="field-label">Klaviyo</label>
                  <p className="map-intro">
                    Pushes every currently-consented customer and imported lead into your
                    Klaviyo list. Safe to re-run any time (e.g. after a new import) — it just
                    updates existing profiles rather than duplicating them.
                  </p>
                  <button
                    className="btn-primary"
                    onClick={runKlaviyoSync}
                    disabled={klaviyoSyncStatus === 'syncing'}
                  >
                    {klaviyoSyncStatus === 'syncing' ? 'Syncing…' : 'Sync all to Klaviyo'}
                  </button>
                  {klaviyoSyncStatus === 'error' && klaviyoSyncError && (
                    <p className="error-text">{klaviyoSyncError}</p>
                  )}
                  {klaviyoSyncStatus === 'done' && klaviyoSyncResult && (
                    <p className="map-intro" style={{ marginTop: 8 }}>
                      Synced {klaviyoSyncResult.synced} of {klaviyoSyncResult.totalUniqueEmails}{' '}
                      unique emails to Klaviyo.
                    </p>
                  )}
                </div>

                <div className="ao-repeat-section">
                  <label className="field-label">Test Neo email</label>
                  <p className="map-intro">
                    Sends a real test email directly through Neo's SMTP servers, bypassing the
                    Resend fallback, so a failure here means something real with the Neo
                    connection itself.
                  </p>
                  <div className="pc-modal-inline-row">
                    <input
                      className="text-input"
                      style={{ flex: 1 }}
                      placeholder="you@example.com"
                      value={testEmailAddress}
                      onChange={(e) => setTestEmailAddress(e.target.value)}
                    />
                    <button
                      className="btn-primary"
                      onClick={sendTestNeoEmail}
                      disabled={testEmailStatus === 'sending' || !testEmailAddress}
                    >
                      {testEmailStatus === 'sending' ? 'Sending…' : 'Send test email'}
                    </button>
                  </div>
                  {testEmailStatus === 'done' && (
                    <p className="map-intro" style={{ marginTop: 8 }}>
                      Sent — check that inbox now.
                    </p>
                  )}
                  {testEmailStatus === 'error' && testEmailError && (
                    <p className="error-text">{testEmailError}</p>
                  )}
                </div>

                <div className="ao-repeat-section">
                  <label className="field-label">Test DPD connection</label>
                  <p className="map-intro">
                    Gets a real access token from DPD using your saved Live credentials, then
                    immediately revokes it. Confirms the connection works end to end — this only
                    tests authentication and never creates a real shipment.
                  </p>
                  <button
                    className="btn-primary"
                    onClick={testDpdConnectionAction}
                    disabled={dpdTestStatus === 'testing'}
                  >
                    {dpdTestStatus === 'testing' ? 'Testing…' : 'Test connection'}
                  </button>
                  {dpdTestStatus === 'done' && dpdTestResult && (
                    <p
                      className="map-intro"
                      style={{ marginTop: 8, color: dpdTestResult.connected ? undefined : '#a3402f' }}
                    >
                      {dpdTestResult.message}
                      {dpdTestResult.keyPreview && (
                        <><br />Key on file: {dpdTestResult.keyPreview}</>
                      )}
                    </p>
                  )}
                </div>

                <div className="ao-repeat-section">
                  <label className="field-label">Find DPD Local service code</label>
                  <p className="map-intro">
                    Looks up which delivery services are actually available for your account,
                    from your kitchen (ST1 4JR) to a sample delivery postcode — using DPD's own
                    lookup, not a guessed code.
                  </p>
                  <div className="pc-modal-inline-row" style={{ marginBottom: 8 }}>
                    <input
                      className="text-input"
                      placeholder="Delivery postcode e.g. M1 2AB"
                      value={dpdLookupPostcode}
                      onChange={(e) => setDpdLookupPostcode(e.target.value)}
                    />
                    <input
                      className="text-input"
                      placeholder="Town e.g. Manchester"
                      value={dpdLookupTown}
                      onChange={(e) => setDpdLookupTown(e.target.value)}
                    />
                  </div>
                  <button
                    className="btn-primary"
                    onClick={lookupDpdServicesAction}
                    disabled={
                      dpdLookupStatus === 'loading' || !dpdLookupPostcode || !dpdLookupTown
                    }
                  >
                    {dpdLookupStatus === 'loading' ? 'Looking up…' : 'Look up'}
                  </button>
                  {dpdLookupStatus === 'error' && dpdLookupError && (
                    <p className="error-text">{dpdLookupError}</p>
                  )}
                  {dpdLookupStatus === 'done' && dpdLookupServices.length > 0 && (
                    <table className="data-table" style={{ marginTop: 12 }}>
                      <thead>
                        <tr>
                          <th>Service</th>
                          <th>Network Code</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dpdLookupServices.map((s, i) => (
                          <tr key={i}>
                            <td>{s.description}</td>
                            <td>{s.networkCode}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                  {dpdLookupStatus === 'done' && dpdLookupServices.length === 0 && (
                    <p className="map-intro" style={{ marginTop: 8 }}>
                      No services returned for this postcode.
                    </p>
                  )}
                </div>
              </div>
          </section>
        )}

        {tab === 'costs' && (
          <section>
            <CostsPanel />
          </section>
        )}

        {tab === 'extras' && (
          <section>
            <ExtrasPanel />
          </section>
        )}

        {tab === 'creators' && (
          <section>
            <CreatorsPanel />
          </section>
        )}

        {tab === 'requests' && (
          <section>
            <RequestsPanel onCount={setRequestsWaiting} />
          </section>
        )}

        {tab === 'calendar' && (
          <section>
            <CalendarPanel />
          </section>
        )}

        {tab === 'bills' && (
          <section>
            <BillsPanel />
          </section>
        )}

        {tab === 'payment-issues' && (
          <section style={{ maxWidth: 900 }}>
            <h1 style={{ fontSize: 22, marginBottom: 4 }}>Payment issues</h1>
            <p style={{ color: '#666', fontSize: 14, marginBottom: 20 }}>
              Customers whose card was declined when their subscription tried to charge. Each one
              gets ONE automatic retry the same evening — only for the rows still saying "Will
              retry tonight" below. You can also charge or delete any of them yourself, any time.
            </p>

            {!paymentFailuresLoaded ? (
              <p style={{ color: '#888' }}>Loading…</p>
            ) : (() => {
              const openFailures = paymentFailures.filter((f: any) => !f.resolved)
              if (openFailures.length === 0) {
                return <p style={{ color: '#888', fontSize: 14 }}>No open payment issues right now.</p>
              }
              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {openFailures.map((f: any) => (
                    <div
                      key={f.id}
                      style={{ border: '1px solid #eee', borderRadius: 10, padding: 16 }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          flexWrap: 'wrap',
                          gap: 8,
                          marginBottom: 8,
                        }}
                      >
                        <div>
                          <div style={{ fontSize: 15, fontWeight: 700 }}>{f.customer_name}</div>
                          <div style={{ fontSize: 13, color: '#888' }}>{f.customer_email}</div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontSize: 15, fontWeight: 700 }}>
                            {f.amount != null ? money(f.amount) : '—'}
                          </div>
                          <div style={{ fontSize: 12.5, color: '#888' }}>
                            {f.delivery_day || '—'} ·{' '}
                            {new Date(f.created_at).toLocaleString('en-GB', {
                              day: '2-digit',
                              month: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                              timeZone: 'Europe/London',
                            })}
                          </div>
                        </div>
                      </div>
                      <div style={{ fontSize: 13.5, color: '#a03030', marginBottom: 12 }}>
                        {f.error_message || 'No reason recorded'}
                      </div>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                        <button
                          className="segment-pill"
                          disabled={paymentFailureUpdating === f.id}
                          onClick={() => handlePaymentFailureUpdate(f.id, { retry_ok: !f.retry_ok })}
                        >
                          {f.retry_ok ? '✓ Will retry tonight' : "✗ Won't retry — click to allow"}
                        </button>
                        <button
                          className="segment-pill segment-pill-active"
                          disabled={paymentFailureCharging === f.id}
                          onClick={() => handleChargeFailureNow(f.id)}
                        >
                          {paymentFailureCharging === f.id ? 'Charging…' : 'Charge again now'}
                        </button>
                        <button
                          style={{
                            padding: '6px 14px',
                            fontSize: 13,
                            borderRadius: 20,
                            border: '1px solid #e0b0b0',
                            color: '#a03030',
                            background: '#fff',
                            cursor: 'pointer',
                          }}
                          disabled={paymentFailureDeleting === f.id}
                          onClick={() => handleDeleteFailure(f.id)}
                        >
                          {paymentFailureDeleting === f.id ? 'Deleting…' : 'Delete — let them re-order'}
                        </button>
                      </div>
                      {paymentFailureMessage[f.id] && (
                        <div style={{ fontSize: 13, color: '#555', marginTop: 8 }}>
                          {paymentFailureMessage[f.id]}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )
            })()}
          </section>
        )}

        {tab === 'email-marketing' && (
          <section>
            <EmailMarketingPanel />
          </section>
        )}

        {tab === 'menu' && (
          <section>
            {loading ? (
              <div className="empty-panel">Loading…</div>
            ) : menuWindows.length === 0 ? (
              <div className="empty-panel">
                No upcoming Wednesday or Sunday window found — set one up first.
              </div>
            ) : (
              <div className="menu-windows-grid">
                {menuWindows.map((w) => {
                  const selected = selectedByWindow[w.id] || []
                  const drop = lastDrop[w.delivery_day]
                  const soldFor = (name: string) => drop?.sold?.[name] || 0
                  return (
                    <div key={w.id} className="menu-window-card">
                      <div className="menu-window-title">
                        {w.delivery_day} — w/c{' '}
                        {new Date(w.week_start_date).toLocaleDateString('en-GB')}
                      </div>
                      {ruleApplies(w.week_start_date) && (() => {
                        const target = targetFor(w.delivery_day, w.week_start_date)
                        const onMenu = menuItems
                          .filter((m) => m.category === 'meal' && selected.includes(m.id))
                          .map((m) => ({ id: m.id, name: m.name, protein: m.protein || null }))
                        const { have, issues } = checkMenu(target, onMenu)
                        return (
                          <div style={{ margin: '6px 0 10px', fontSize: 13 }}>
                            <div>
                              {(Object.keys(target) as Protein[]).map((k) => (
                                <span key={k} style={{ marginRight: 10 }}>
                                  {PROTEIN_LABEL[k]} {have[k] || 0}/{target[k]}
                                </span>
                              ))}
                            </div>
                            <div style={{ marginTop: 4, color: issues.length ? '#b42318' : '#067647' }}>
                              {issues.length ? `Needs: ${issues.join(', ')}` : 'Matches the weekly rule'}
                            </div>
                            {issues.length > 0 && (
                              <button
                                type="button"
                                className="btn-primary"
                                style={{ marginTop: 6 }}
                                onClick={() => fillMenuToRule(w.id)}
                              >
                                Fill to rule
                              </button>
                            )}
                          </div>
                        )
                      })()}
                      <div className="menu-window-count">
                        {selected.length} dishes on
                        {drop
                          ? ` · sold last ${w.delivery_day} (${new Date(drop.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}) shown beside each dish`
                          : ''}
                      </div>

                      {PROTEIN_GROUPS.map((group) => {
                        const groupItems = menuItems
                          .filter((m) => proteinGroupFor(m.name, m.category) === group.key)
                          .sort((a, b) => a.name.localeCompare(b.name))
                        if (groupItems.length === 0) return null
                        const onCount = groupItems.filter((m) => selected.includes(m.id)).length
                        const soldTotal = groupItems.reduce((sum, m) => sum + soldFor(m.name), 0)
                        const soldOn = groupItems
                          .filter((m) => selected.includes(m.id))
                          .reduce((sum, m) => sum + soldFor(m.name), 0)
                        return (
                        <div key={group.key} className="menu-category-block">
                          <div className="menu-category-title">
                            {group.label} — {onCount} on this menu
                            {drop ? ` · ${soldTotal} sold last time (${soldOn} of those still on)` : ''}
                          </div>
                          {groupItems
                            .map((item) => {
                              const isOn = selected.includes(item.id)
                              const isToggling = togglingItem === `${w.id}-${item.id}`
                              return (
                                <label key={item.id} className="menu-item-row">
                                  <span className="menu-item-name">{item.name}</span>
                                  {drop && (
                                    <span className="menu-item-price" title={`Sold in the last ${w.delivery_day} drop`}>
                                      {soldFor(item.name)} sold
                                    </span>
                                  )}
                                  <span className="menu-item-price">
                                    {item.price != null ? money(item.price) : ''}
                                  </span>
                                  <button
                                    type="button"
                                    role="switch"
                                    aria-checked={isOn}
                                    aria-label={`${item.name} on ${w.delivery_day} menu`}
                                    disabled={isToggling}
                                    className={`menu-toggle ${isOn ? 'menu-toggle-on' : ''}`}
                                    onClick={() => toggleMenuItem(w.id, item.id, isOn)}
                                  >
                                    <span className="menu-toggle-knob" />
                                  </button>
                                </label>
                              )
                            })}
                        </div>
                        )
                      })}
                    </div>
                  )
                })}
              </div>
            )}

            {menuItems.length > 0 && (
              <details className="menu-window-card" style={{ marginTop: 16 }}>
                <summary className="menu-window-title" style={{ cursor: 'pointer' }}>
                  Dish ingredients and allergens — shown on the menu (
                  {menuItems.filter((m) => (m.ingredients || '').trim()).length} of {menuItems.length} filled in)
                </summary>
                <p className="cook-sheet-collapse-meta" style={{ margin: '8px 0 12px' }}>
                  Ingredients show behind the (i). Allergens show as the red tags on each dish — separate them with a semicolon, e.g. milk; wheat; sesame.
                </p>
                {menuItems.map((item) => {
                  const saved = item.ingredients || ''
                  const draft = ingredientDrafts[item.id] ?? saved
                  const savedAllergens = item.allergens || ''
                  const allergenDraft = allergenDrafts[item.id] ?? savedAllergens
                  const dirty = draft !== saved || allergenDraft !== savedAllergens
                  return (
                    <div key={item.id} style={{ marginBottom: 14 }}>
                      <div className="menu-item-name" style={{ marginBottom: 4 }}>{item.name}</div>
                      <textarea
                        className="text-input"
                        rows={3}
                        style={{ width: '100%' }}
                        aria-label={`Ingredients for ${item.name}`}
                        placeholder="e.g. Chicken breast, basmati rice, peas, double cream, garlic, paprika…"
                        value={draft}
                        onChange={(e) => setIngredientDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))}
                      />
                      <input
                        className="text-input"
                        style={{ width: '100%', marginTop: 6 }}
                        aria-label={`Allergens for ${item.name}`}
                        placeholder="Allergens, separated by ; e.g. milk; wheat; sesame"
                        value={allergenDraft}
                        onChange={(e) => setAllergenDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))}
                      />
                      <button
                        className="segment-pill"
                        style={{ marginTop: 6 }}
                        disabled={!dirty}
                        onClick={() => saveIngredients(item.id, draft, allergenDraft)}
                      >
                        {ingredientSavedId === item.id ? 'Saved ✓' : 'Save'}
                      </button>
                    </div>
                  )
                })}
              </details>
            )}
          </section>
        )}

        {tab === 'delivery' && (
          <section>
            <StokeDeliveryUpdatePanel />
            <div className="pc-modal-section" style={{ marginTop: 12 }}>
              <label className="field-label">🏷 Print Labels</label>
              <div
                className="pc-modal-inline-row"
                style={{ marginBottom: 10, flexWrap: 'wrap', position: 'relative' }}
              >
                {printLabelsWindowOptions.map((t) => {
                  const iso = t.week
                    ? t.week.split('/').reverse().join('-')
                    : ''
                  return (
                    <button
                      key={t.key}
                      className={`segment-pill ${printLabelsFrom === iso && !printLabelsTo ? 'segment-pill-active' : ''}`}
                      onClick={() => {
                        setPrintLabelsFrom(iso)
                        setPrintLabelsTo('')
                      }}
                    >
                      {t.day} {t.week || ''} ({t.count})
                    </button>
                  )
                })}
                <button
                  className={`segment-pill ${printLabelsFrom || printLabelsTo ? 'segment-pill-active' : ''}`}
                  aria-label="Pick delivery date or range"
                  onClick={() => setShowPrintDates((v) => !v)}
                >
                  {printLabelsFrom
                    ? `📅 ${new Date(printLabelsFrom).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit' })}${printLabelsTo ? ` – ${new Date(printLabelsTo).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit' })}` : ''}`
                    : '📅'}
                </button>
                {showPrintDates && (
                  <div className="pc-date-popover">
                    <input
                      type="date"
                      className="text-input"
                      value={printLabelsFrom}
                      onChange={(e) => setPrintLabelsFrom(e.target.value)}
                      aria-label="Delivery date (or start of range)"
                    />
                    <span className="cook-sheet-collapse-meta">to</span>
                    <input
                      type="date"
                      className="text-input"
                      value={printLabelsTo}
                      onChange={(e) => setPrintLabelsTo(e.target.value)}
                      aria-label="End of range (optional)"
                    />
                    <button
                      className="segment-pill"
                      onClick={() => {
                        setPrintLabelsFrom('')
                        setPrintLabelsTo('')
                        setShowPrintDates(false)
                      }}
                    >
                      All dates
                    </button>
                    <button
                      className="segment-pill segment-pill-active"
                      onClick={() => setShowPrintDates(false)}
                    >
                      Done
                    </button>
                  </div>
                )}
              </div>
              <div style={{ marginBottom: 6, fontSize: 12, fontWeight: 700, letterSpacing: 1, textTransform: 'uppercase', color: '#888' }}>
                Packing slips
              </div>
              <div className="pc-modal-inline-row">
                <button
                  className="segment-pill"
                  onClick={() => printPackingSlipsForRegion('stoke')}
                  disabled={printLabelsStatus === 'working'}
                >
                  🧾 Stoke ({printLabelsStokeCount})
                </button>
                <button
                  className="segment-pill"
                  onClick={() => printPackingSlipsForRegion('nationwide')}
                  disabled={printLabelsStatus === 'working'}
                >
                  🧾 Nationwide — all ({deliverableOrders.length - printLabelsStokeCount})
                </button>
                <button
                  className="segment-pill"
                  onClick={printAllStokePackingLabels}
                  disabled={printLabelsStatus === 'working'}
                >
                  📦 Outstanding Stoke ({outstandingStokeCount} left of {printLabelsStokeCount})
                </button>
              </div>
              <div className="pc-modal-inline-row" style={{ marginTop: 8 }}>
                <span style={{ fontSize: 13, color: '#888', alignSelf: 'center', marginRight: 4 }}>
                  Nationwide by box size:
                </span>
                <button
                  className="segment-pill"
                  onClick={() => printPackingSlipsForRegion('nationwide', 'small')}
                  disabled={printLabelsStatus === 'working'}
                >
                  Small ({deliverableOrders.filter((o) => !isStokeOrder(o) && boxSizeForOrder(o) === 'small').length})
                </button>
                <button
                  className="segment-pill"
                  onClick={() => printPackingSlipsForRegion('nationwide', 'medium')}
                  disabled={printLabelsStatus === 'working'}
                >
                  Medium ({deliverableOrders.filter((o) => !isStokeOrder(o) && boxSizeForOrder(o) === 'medium').length})
                </button>
                <button
                  className="segment-pill"
                  onClick={() => printPackingSlipsForRegion('nationwide', 'large')}
                  disabled={printLabelsStatus === 'working'}
                >
                  Large ({deliverableOrders.filter((o) => !isStokeOrder(o) && boxSizeForOrder(o) === 'large').length})
                </button>
              </div>
              <div style={{ margin: '18px 0 6px', fontSize: 12, fontWeight: 700, letterSpacing: 1, textTransform: 'uppercase', color: '#888' }}>
                Shipping labels (DPD, 4×6)
              </div>
              <div className="pc-modal-inline-row">
                <button
                  className="btn-primary"
                  onClick={() => printAllShippingLabels()}
                  disabled={printLabelsStatus === 'working'}
                >
                  {printLabelsStatus === 'working'
                    ? `Working… ${printLabelsProgress}`
                    : `🚚 Outstanding labels (${outstandingShippingCount} left of ${deliverableOrders.length - printLabelsStokeCount})`}
                </button>
                <button
                  className="segment-pill"
                  onClick={printGeneratedShippingLabels}
                  disabled={printLabelsStatus === 'working'}
                >
                  🏷️ Already generated ({deliverableOrders.filter((o) => !isStokeOrder(o) && !!o.dpd_shipment_id).length})
                </button>
              </div>
              <div className="pc-modal-inline-row" style={{ marginTop: 8 }}>
                <span style={{ fontSize: 13, color: '#888', alignSelf: 'center', marginRight: 4 }}>
                  Nationwide by box size:
                </span>
                <button
                  className="segment-pill"
                  onClick={() => printAllShippingLabels('small')}
                  disabled={printLabelsStatus === 'working'}
                >
                  Small ({deliverableOrders.filter((o) => !isStokeOrder(o) && boxSizeForOrder(o) === 'small').length})
                </button>
                <button
                  className="segment-pill"
                  onClick={() => printAllShippingLabels('medium')}
                  disabled={printLabelsStatus === 'working'}
                >
                  Medium ({deliverableOrders.filter((o) => !isStokeOrder(o) && boxSizeForOrder(o) === 'medium').length})
                </button>
                <button
                  className="segment-pill"
                  onClick={() => printAllShippingLabels('large')}
                  disabled={printLabelsStatus === 'working'}
                >
                  Large ({deliverableOrders.filter((o) => !isStokeOrder(o) && boxSizeForOrder(o) === 'large').length})
                </button>
              </div>
              {printLabelsError && (
                <p className="error-text" style={{ marginTop: 8 }}>
                  {printLabelsError}
                </p>
              )}
            </div>
            <div className="pc-modal-section" style={{ marginTop: 12 }}>
                <div className="location-summary">
                  <div className="dpd-card">
                    <div className="dpd-label">Estimated DPD cost (outside Stoke)</div>
                    <div className="dpd-value">{money(dpdEstimate)}</div>
                    <div className="dpd-meta">
                      {outsideStokeCount} deliveries × {money(DPD_COST_PER_DELIVERY)}
                    </div>
                  </div>
                </div>

                <div className="cook-sheet-panel">
                  <div className="cook-sheet-header-row">
                    <button
                      type="button"
                      className="cook-sheet-collapse-toggle"
                      onClick={() => setShowStokeRoute((v) => !v)}
                    >
                      <span className="cook-sheet-title">
                        {showStokeRoute ? '\u25be' : '\u25b8'} 🚐 Stoke route planner
                      </span>
                      <span className="cook-sheet-collapse-meta">
                        {stokeRouteBaseStops.length} stops
                      </span>
                    </button>
                  </div>
                  {showStokeRoute && (
                    <>
                      {!stokeRouteSingleDate && (
                        <p className="pc-error-text">
                          Pick a single delivery date above (no range) — the route plans one day.
                        </p>
                      )}
                      <div className="pc-modal-inline-row">
                        <button
                          className="segment-pill segment-pill-active"
                          onClick={buildStokeRoute}
                          disabled={stokeRouteStatus === 'working'}
                        >
                          {stokeRouteStatus === 'working'
                            ? 'Building\u2026'
                            : stokeRouteStops.length
                              ? '\u21bb Rebuild route'
                              : 'Build optimised route'}
                        </button>
                        {(stokeRouteStops.length > 0 || stokeRouteDone.length > 0) && (
                          <button className="segment-pill" onClick={resetStokeRoute}>
                            Reset
                          </button>
                        )}
                        <button className="segment-pill" onClick={copyStokeEmails}>
                          {stokeEmailsCopied
                            ? 'Copied!'
                            : `\u2709 Copy ${stokeRouteEmails.length} customer emails`}
                        </button>
                        {stokeRouteStops.length > 0 && (
                          <span className="cook-sheet-collapse-meta">
                            ~{stokeRouteKm.toFixed(1)} km round trip · {stokeRouteStops.length} stops
                          </span>
                        )}
                      </div>
                      {stokeRouteError && <p className="pc-error-text">{stokeRouteError}</p>}
                      {stokeRouteStops.length > 0 && (
                        <>
                          <div ref={stokeRouteMapRef} className="stoke-route-map" />
                          <div className="pc-modal-inline-row">
                            {(['google', 'apple', 'waze'] as const).map((app) => (
                              <button
                                key={app}
                                className={`segment-pill ${stokeNavApp === app ? 'segment-pill-active' : ''}`}
                                onClick={() => setStokeNavApp(app)}
                              >
                                {app === 'google'
                                  ? 'Google Maps'
                                  : app === 'apple'
                                    ? 'Apple Maps'
                                    : 'Waze'}
                              </button>
                            ))}
                            <button className="segment-pill" onClick={copyStokeRouteLinks}>
                              {stokeRouteLinksCopied ? 'Copied!' : '🔗 Copy route to share'}
                            </button>
                          </div>
                          {stokeNavApp === 'google' ? (
                            <div className="pc-modal-inline-row">
                              {stokeRouteLegs.map((leg) => (
                                <a
                                  key={leg.label}
                                  className="segment-pill"
                                  href={leg.url}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  🗺 {leg.label} in Google Maps
                                </a>
                              ))}
                            </div>
                          ) : (
                            <p className="map-intro">
                              {stokeNavApp === 'apple' ? 'Apple Maps' : 'Waze'} takes one stop per
                              link — tap Go on each stop as you drive, or Copy route to share and
                              tap down the list from your messages.
                            </p>
                          )}
                        </>
                      )}
                      <div className="pc-modal-inline-row" style={{ alignItems: 'center' }}>
                        <span className="cook-sheet-collapse-meta">Drivers:</span>
                        {stokeDrivers.length > 0 && (
                          <button
                            className={`segment-pill ${stokeViewDriver === 'all' ? 'segment-pill-active' : ''}`}
                            onClick={() => setStokeViewDriver('all')}
                          >
                            All
                          </button>
                        )}
                        {stokeDrivers.map((d) => (
                          <span key={d} style={{ display: 'inline-flex', gap: 2 }}>
                            <button
                              className={`segment-pill ${stokeViewDriver === d ? 'segment-pill-active' : ''}`}
                              onClick={() => setStokeViewDriver(d)}
                            >
                              {d}
                              {stokeRouteGroups.find((g) => g.driver === d)
                                ? ` (${stokeRouteGroups.find((g) => g.driver === d)!.stops.length})`
                                : ''}
                            </button>
                            <button
                              className="segment-pill"
                              title={`Remove ${d}`}
                              onClick={() => {
                                if (!window.confirm(`Remove driver ${d}? Their stops go back to unassigned.`)) return
                                setStokeDrivers((prev) => prev.filter((x) => x !== d))
                                setStokeAssign((prev) => {
                                  const next = { ...prev }
                                  for (const k of Object.keys(next)) if (next[k] === d) delete next[k]
                                  return next
                                })
                                setStokeViewDriver('all')
                              }}
                            >
                              ×
                            </button>
                          </span>
                        ))}
                        <input
                          className="text-input"
                          style={{ maxWidth: 140 }}
                          placeholder="Driver name"
                          value={stokeNewDriver}
                          onChange={(e) => setStokeNewDriver(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') (e.currentTarget.nextElementSibling as HTMLButtonElement | null)?.click()
                          }}
                        />
                        <button
                          className="segment-pill"
                          onClick={() => {
                            const name = stokeNewDriver.trim()
                            if (!name || stokeDrivers.some((d) => d.toLowerCase() === name.toLowerCase())) return
                            setStokeDrivers((prev) => [...prev, name])
                            setStokeNewDriver('')
                          }}
                        >
                          + Add driver
                        </button>
                      </div>
                      {stokeDrivers.length > 0 && (
                        <p className="map-intro">
                          Pick a driver on each stop, then hit Rebuild route to optimise each driver's run
                          separately.
                        </p>
                      )}
                      {stokeDrivers.length > 0 && stokeRouteStops.length > 0 && (
                        <div className="pc-modal-inline-row" style={{ alignItems: 'center' }}>
                          {stokeDrivers.map((d) => (
                            <button key={d} className="segment-pill" onClick={() => shareDriverLinks(d)}>
                              📲 Copy {d}&apos;s link
                            </button>
                          ))}
                          {stokeDriverLinksMsg && <span className="cook-sheet-collapse-meta">{stokeDriverLinksMsg}</span>}
                          <span className="cook-sheet-collapse-meta">
                            Each driver gets a private page with just their stops. It works for 3 hours after they first open it.
                          </span>
                        </div>
                      )}
                      {stokeDrivers.length > 0 && (
                        <div className="pc-modal-inline-row" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
                          <button
                            className={`segment-pill ${stokeSelectMode ? 'segment-pill-active' : ''}`}
                            onClick={() => {
                              setStokeSelectMode((v) => !v)
                              setStokeSelected([])
                            }}
                          >
                            {stokeSelectMode ? 'Done selecting' : 'Select multiple'}
                          </button>
                          {stokeSelectMode && (
                            <>
                              <button
                                className="segment-pill"
                                onClick={() =>
                                  setStokeSelected(
                                    (stokeRouteStops.length ? stokeRouteGroups.flatMap((g) => g.stops) : stokeRouteBaseStops)
                                      .filter((st) => stokeViewDriver === 'all' || (stokeAssign[st.key] || '') === stokeViewDriver)
                                      .map((st) => st.key)
                                  )
                                }
                              >
                                Select all shown
                              </button>
                              <button className="segment-pill" onClick={() => setStokeSelected([])}>
                                Clear
                              </button>
                              <span className="cook-sheet-collapse-meta">{stokeSelected.length} selected · assign to:</span>
                              {stokeDrivers.map((d) => (
                                <button
                                  key={d}
                                  className="segment-pill"
                                  disabled={!stokeSelected.length}
                                  onClick={() => {
                                    setStokeAssign((prev) => {
                                      const next = { ...prev }
                                      for (const k of stokeSelected) next[k] = d
                                      return next
                                    })
                                    setStokeSelected([])
                                  }}
                                >
                                  {d}
                                </button>
                              ))}
                              <button
                                className="segment-pill"
                                disabled={!stokeSelected.length}
                                onClick={() => {
                                  setStokeAssign((prev) => {
                                    const next = { ...prev }
                                    for (const k of stokeSelected) delete next[k]
                                    return next
                                  })
                                  setStokeSelected([])
                                }}
                              >
                                Unassign
                              </button>
                            </>
                          )}
                        </div>
                      )}
                      <ul className="stoke-route-list">
                        {(stokeRouteStops.length ? stokeRouteGroups.flatMap((g) => g.stops) : stokeRouteBaseStops)
                          .filter(
                            (st) =>
                              stokeViewDriver === 'all' ||
                              (stokeAssign[st.key] || '') === stokeViewDriver
                          )
                          .map(
                          (st, i) => (
                            <li key={st.key} style={stokeRouteDone.includes(st.key) ? { opacity: 0.5 } : undefined}>
                              <label className="stoke-route-row">
                                {stokeSelectMode ? (
                                  <input
                                    type="checkbox"
                                    aria-label="Select stop"
                                    checked={stokeSelected.includes(st.key)}
                                    onChange={() =>
                                      setStokeSelected((prev) =>
                                        prev.includes(st.key) ? prev.filter((k) => k !== st.key) : [...prev, st.key]
                                      )
                                    }
                                  />
                                ) : (
                                  <input
                                    type="checkbox"
                                    checked={!stokeRouteExcluded.includes(st.key)}
                                    onChange={() =>
                                      setStokeRouteExcluded((prev) =>
                                        prev.includes(st.key)
                                          ? prev.filter((k) => k !== st.key)
                                          : [...prev, st.key]
                                      )
                                    }
                                  />
                                )}
                                <span className="stoke-route-num">
                                  {stokeRouteStops.length ? `${stokeNumByKey.get(st.key) ?? i + 1}.` : '\u2022'}
                                </span>
                                <span className="stoke-route-name">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.preventDefault()
                                      e.stopPropagation()
                                      setStokeRouteOpen((prev) => (prev === st.key ? null : st.key))
                                    }}
                                    style={{
                                      background: 'none',
                                      border: 'none',
                                      padding: 0,
                                      font: 'inherit',
                                      color: 'inherit',
                                      cursor: 'pointer',
                                      textDecoration: stokeRouteDone.includes(st.key) ? 'line-through' : 'underline dotted',
                                      textAlign: 'left',
                                    }}
                                  >
                                    {st.name}
                                  </button>
                                  {st.orderCount > 1 ? ` \u00d7${st.orderCount} boxes` : ''}
                                </span>
                                <span className="stoke-route-addr">
                                  {st.address} · {st.postcode}
                                </span>
                                {stokeDrivers.length > 0 && (
                                  <select
                                    value={stokeDrivers.includes(stokeAssign[st.key]) ? stokeAssign[st.key] : ''}
                                    onClick={(e) => e.stopPropagation()}
                                    onChange={(e) => {
                                      const v = e.target.value
                                      setStokeAssign((prev) => {
                                        const next = { ...prev }
                                        if (v) next[st.key] = v
                                        else delete next[st.key]
                                        return next
                                      })
                                    }}
                                  >
                                    <option value="">Unassigned</option>
                                    {stokeDrivers.map((d) => (
                                      <option key={d} value={d}>
                                        {d}
                                      </option>
                                    ))}
                                  </select>
                                )}
                                <span className="stoke-route-pin-btns">
                                  <button
                                    type="button"
                                    className={`stoke-route-pin-btn ${stokeRouteFirsts.includes(st.key) ? 'stoke-route-pin-btn-active' : ''}`}
                                    onClick={(e) => {
                                      e.preventDefault()
                                      toggleStokePin(st.key, 'first')
                                    }}
                                  >
                                    1st
                                  </button>
                                  <button
                                    type="button"
                                    className={`stoke-route-pin-btn ${stokeRouteLasts.includes(st.key) ? 'stoke-route-pin-btn-active' : ''}`}
                                    onClick={(e) => {
                                      e.preventDefault()
                                      toggleStokePin(st.key, 'last')
                                    }}
                                  >
                                    Last
                                  </button>
                                </span>
                                {(
                                  <button
                                    type="button"
                                    className={`stoke-route-pin-btn ${stokeRouteDone.includes(st.key) ? 'stoke-route-pin-btn-active' : ''}`}
                                    onClick={(e) => {
                                      e.preventDefault()
                                      e.stopPropagation()
                                      toggleStokeDone(st.key)
                                    }}
                                  >
                                    {stokeRouteDone.includes(st.key) ? '\u2713 Done' : 'Done'}
                                  </button>
                                )}
                                {stokeRouteStops.length > 0 && (
                                  <a
                                    className="stoke-route-go"
                                    href={stokeNavUrl(stokeNavApp, st.lat, st.lon)}
                                    target="_blank"
                                    rel="noreferrer"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    Go ▸
                                  </a>
                                )}
                              </label>
                              {stokeRouteOpen === st.key && (() => {
                                const fresh = stokeRouteBaseStops.find((b) => b.key === st.key)
                                const phones = (fresh?.phones?.length ? fresh.phones : st.phones) || []
                                const emails = (fresh?.emails?.length ? fresh.emails : st.emails) || []
                                return (
                                  <div className="map-intro" style={{ margin: '4px 0 8px 32px' }}>
                                    <div>
                                      <strong>Phone:</strong>{' '}
                                      {phones.length
                                        ? phones.map((ph, idx) => (
                                            <span key={ph}>
                                              {idx > 0 ? ', ' : ''}
                                              <a href={`tel:${ph.replace(/\s+/g, '')}`}>{ph}</a>
                                            </span>
                                          ))
                                        : 'no number on file'}
                                    </div>
                                    <div>
                                      <strong>Email:</strong>{' '}
                                      {emails.length
                                        ? emails.map((em, idx) => (
                                            <span key={em}>
                                              {idx > 0 ? ', ' : ''}
                                              <a href={`mailto:${em}`}>{em}</a>
                                            </span>
                                          ))
                                        : 'no email on file'}
                                    </div>
                                  </div>
                                )
                              })()}
                            </li>
                          )
                        )}
                      </ul>
                      {(() => {
                        const all = stokeRouteStops.length ? stokeRouteStops : stokeRouteBaseStops
                        const doneRows = all.filter((st) => stokeRouteDone.includes(st.key))
                        return (
                          <div className="stoke-route-template">
                            <div className="cook-sheet-header-row">
                              <span className="area-map-title">
                                Completed deliveries ({doneRows.length} of {all.length})
                              </span>
                            </div>
                            {doneRows.length === 0 ? (
                              <p className="map-intro">Nothing ticked Done yet.</p>
                            ) : (
                              <ul className="stoke-route-list">
                                {doneRows.map((st) => (
                                  <li key={st.key} className="stoke-route-row">
                                    <span className="stoke-route-num">{'\u2713'}</span>
                                    <span className="stoke-route-name">
                                      {st.name}
                                      {st.orderCount > 1 ? ` \u00d7${st.orderCount} boxes` : ''}
                                      {stokeAssign[st.key] ? ` \u00b7 ${stokeAssign[st.key]}` : ''}
                                    </span>
                                    <span className="stoke-route-addr">
                                      {st.address} \u00b7 {st.postcode}
                                    </span>
                                    <button
                                      type="button"
                                      className="stoke-route-pin-btn"
                                      onClick={() => toggleStokeDone(st.key)}
                                    >
                                      Undo
                                    </button>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        )
                      })()}
                      {stokeRouteStops.length > 0 && (
                        <p className="map-intro">
                          {stokeRouteDone.length} of {stokeRouteStops.length} delivered. Done ticks
                          and the route are saved automatically; nothing is emailed.
                        </p>
                      )}
                      {stokeRouteStops.length > 0 &&
                        stokeRouteBaseStops.some(
                          (b) =>
                            !stokeRouteExcluded.includes(b.key) &&
                            !stokeRouteStops.some((st) => st.key === b.key)
                        ) && (
                          <p className="pc-error-text">
                            New stops have appeared since this route was built — hit Rebuild route to
                            add them (stops you've ticked Done stay as they are).
                          </p>
                        )}
                      {stokeRouteStops.length > 0 && stokeRouteExcluded.length > 0 && (
                        <p className="map-intro">Ticks changed — hit Rebuild route to re-optimise.</p>
                      )}
                      <div className="stoke-route-template">
                        <div className="cook-sheet-header-row">
                          <span className="area-map-title">Delivery update email template</span>
                          <button className="segment-pill" onClick={copyStokeTemplate}>
                            {stokeTemplateCopied ? 'Copied!' : 'Copy template'}
                          </button>
                        </div>
                        <pre className="stoke-route-template-pre">{stokeEmailTemplate}</pre>
                        <p className="map-intro">
                          Paste the copied emails into <strong>BCC</strong> (never To/CC), fill the
                          two times, send from info@prepcuisines.co.uk.
                        </p>
                      </div>
                    </>
                  )}
                </div>
            </div>
          </section>
        )}

        {tab === 'delivery' && (
          <section>
            <p className="map-intro">
              Real map of delivery postcodes, pin size shows order count. Shows orders being
              delivered on the selected date, or everything since launch if no date is picked.
            </p>
            <div className="toolbar">
              <label className="field-label" htmlFor="map-date" style={{ marginBottom: 0 }}>
                Filter by delivery date
              </label>
              <input
                id="map-date"
                type="date"
                className="text-input search-input"
                value={mapDateFilter}
                onChange={(e) => {
                  const value = e.target.value
                  setMapDateFilter(value)
                  loadMapPoints(value || undefined)
                }}
              />
              {mapDateFilter && (
                <button
                  className="segment-pill"
                  onClick={() => {
                    setMapDateFilter('')
                    loadMapPoints()
                  }}
                >
                  Clear (show all)
                </button>
              )}
            </div>
            {loading ? (
              <div className="empty-panel">Loading…</div>
            ) : mapPoints.length === 0 ? (
              <div className="empty-panel">No located orders yet.</div>
            ) : (
              <div className="map-panel">
                <div ref={leafletMapRef} className="leaflet-map-container" />
                <div className="map-list">
                  {mapPoints
                    .slice()
                    .sort((a, b) => b.count - a.count)
                    .map((p) => (
                      <div key={p.postcode} className="map-list-row">
                        <span className="map-list-postcode">{p.postcode}</span>
                        <span className="map-list-count">
                          {p.count} order{p.count !== 1 ? 's' : ''}
                        </span>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </section>
        )}

        {tab === 'insights' && (
          <div className="pc-modal-inline-row" style={{ marginBottom: 12 }}>
            {(
              [
                ['business', 'Business'],
                ['product', 'Products'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                className={`segment-pill ${analyticsView === key ? 'segment-pill-active' : ''}`}
                onClick={() => setAnalyticsView(key)}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {tab === 'insights' && analyticsView === 'business' && (
          <section className="insights-block">
                {locationBreakdown.length > 0 && (
                  <div className="area-map">
                    <button
                      type="button"
                      className="area-map-toggle"
                      onClick={() => setShowAreaMap((v) => !v)}
                    >
                      <span className="area-map-title">Orders by area</span>
                      <span className="area-map-meta">
                        {locationBreakdown.length} areas {showAreaMap ? '▴' : '▾'}
                      </span>
                    </button>
                    {showAreaMap &&
                      locationBreakdown.map((a) => (
                        <div key={a.area} className="area-row">
                          <span className="area-name">{a.area}</span>
                          <div className="area-bar-track">
                            <div className="area-bar-fill" style={{ width: `${a.pct}%` }} />
                          </div>
                          <span className="area-count">{a.count}</span>
                        </div>
                      ))}
                  </div>
                )}
          </section>
        )}

        {tab === 'insights' && analyticsView === 'business' && (
          <section>
            <div className="insights-period-row" style={{ position: 'relative' }}>
              <div className="segment-pills" role="tablist" aria-label="Insights date filter">
                {(
                  [
                    { key: 'today', label: 'Today' },
                    { key: 'week', label: 'This week' },
                    { key: 'month', label: 'This month' },
                    { key: 'all', label: 'All time' },
                    { key: 'custom', label: 'Custom' },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.key}
                    className={`segment-pill ${insightsPeriod === p.key ? 'segment-pill-active' : ''}`}
                    onClick={() => {
                      setInsightsPeriod(p.key)
                      if (p.key !== 'custom') loadInsightsOverview(p.key)
                    }}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <button
                className={`segment-pill ${insightsPeriod === 'custom' ? 'segment-pill-active' : ''}`}
                aria-label="Custom date range"
                onClick={() => {
                  setInsightsPeriod('custom')
                  setShowInsightsDates((v) => !v)
                }}
              >
                {insightsPeriod === 'custom' && insightsCustomFrom
                  ? `📅 ${new Date(insightsCustomFrom).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit' })}${insightsCustomTo ? ` – ${new Date(insightsCustomTo).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit' })}` : ''}`
                  : '📅'}
              </button>
              {showInsightsDates && (
                <div className="pc-date-popover">
                  <input
                    type="date"
                    className="text-input"
                    value={insightsCustomFrom}
                    onChange={(e) => setInsightsCustomFrom(e.target.value)}
                  />
                  <span className="cook-sheet-collapse-meta">to</span>
                  <input
                    type="date"
                    className="text-input"
                    value={insightsCustomTo}
                    onChange={(e) => setInsightsCustomTo(e.target.value)}
                  />
                  <button
                    className="segment-pill segment-pill-active"
                    onClick={() => {
                      loadInsightsOverview('custom', insightsCustomFrom, insightsCustomTo)
                      setShowInsightsDates(false)
                    }}
                  >
                    Apply
                  </button>
                </div>
              )}
            </div>

            {/* 1. Next delivery */}
            <div className="insights-block">
              <h2 className="insights-block-title">
                Next delivery
                {nextDelivery ? ` — ${nextDelivery.dayName} (w/c ${new Date(nextDelivery.date).toLocaleDateString('en-GB')})` : ''}
              </h2>
              {!nextDelivery ? (
                <div className="empty-panel">No upcoming delivery window found.</div>
              ) : (
                <>
                  <div className="stat-grid">
                    <StatCard label="Total orders" value={nextDelivery.totalOrders} />
                    <StatCard label="Total meals" value={nextDelivery.totalMeals} />
                    <StatCard label="Revenue" value={money(nextDelivery.revenue)} accent />
                    <StatCard label="Avg. order value" value={money(nextDelivery.avgOrderValue)} />
                    <StatCard
                      label="Avg. meals/order"
                      value={nextDelivery.avgMealsPerOrder.toFixed(1)}
                    />
                    <StatCard label="Subscription orders" value={nextDelivery.subscriptionOrders} />
                    <StatCard label="PAYG orders" value={nextDelivery.paygOrders} />
                  </div>
                </>
              )}
            </div>

            {/* 2. Customer summary */}
            <div className="insights-block">
              <h2 className="insights-block-title">Customer summary</h2>
              {!insightsCustomerSummary ? (
                <div className="empty-panel">Loading…</div>
              ) : (
                <div className="stat-grid">
                  <StatCard label="New customers" value={insightsCustomerSummary.newCustomers} />
                  <StatCard
                    label="Returning customers"
                    value={insightsCustomerSummary.returningCustomers}
                  />
                  <StatCard
                    label="Repeat purchase rate"
                    value={`${insightsCustomerSummary.repeatPurchaseRate}%`}
                  />
                  <StatCard
                    label="Avg. reorder time"
                    value={
                      insightsCustomerSummary.avgReorderDays !== null
                        ? `${insightsCustomerSummary.avgReorderDays}d`
                        : '—'
                    }
                  />
                  <StatCard
                    label="Active subscriptions"
                    value={insightsCustomerSummary.activeSubscriptions}
                    accent
                  />
                </div>
              )}
            </div>

            {/* 3. Production summary */}
            <div className="insights-block">
              <h2 className="insights-block-title">Production summary — next delivery</h2>
              {!nextDelivery || nextDelivery.topDishes.length === 0 ? (
                <div className="empty-panel">No orders for the next window yet.</div>
              ) : (
                <>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Top 5 dishes needed</th>
                          <th>Quantity</th>
                        </tr>
                      </thead>
                      <tbody>
                        {nextDelivery.topDishes.map((d) => (
                          <tr key={d.name}>
                            <td>{d.name}</td>
                            <td className="num">{d.qty}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="map-intro" style={{ marginTop: 14 }}>
                    Protein breakdown (approximate — based on dish name keywords, not a real
                    ingredient database):{' '}
                    {nextDelivery.proteinBreakdown.map((p) => `${p.protein} ${p.qty}`).join(' · ')}
                  </p>
                  <div className="empty-panel" style={{ marginTop: 10 }}>
                    Ingredients required and packaging required aren't shown — there's no recipe
                    or ingredient database set up in this system yet, so these can't be computed
                    honestly.
                  </div>
                </>
              )}
            </div>

            {/* 4. Financial summary */}
            <div className="insights-block">
              <h2 className="insights-block-title">Financial summary</h2>
              {!insightsFinancial ? (
                <div className="empty-panel">Loading…</div>
              ) : (
                <>
                  <div className="stat-grid">
                    <StatCard label="Revenue" value={money(insightsFinancial.revenue)} accent />
                    <StatCard label="Discounts" value="—" />
                    <StatCard
                      label="Delivery cost (est.)"
                      value={money(insightsFinancial.deliveryCostEstimate)}
                    />
                  </div>
                  <div className="empty-panel" style={{ marginTop: 10 }}>
                    Ingredient costs, packaging costs, gross profit, margin, and profit per
                    order/meal aren't shown — no cost data has been entered yet. Add ingredient
                    and packaging cost data to unlock real profit figures instead of guessed ones.
                  </div>
                </>
              )}
            </div>

            {/* 5. Alerts and actions */}
            <div className="insights-block">
              <h2 className="insights-block-title">Alerts & actions</h2>
              {!insightsAlerts ? (
                <div className="empty-panel">Loading…</div>
              ) : (
                <div className="alerts-grid">
                  <div className="alert-card">
                    <div className="alert-card-value">{insightsAlerts.failedPaymentsCount}</div>
                    <div className="alert-card-label">Failed payments</div>
                  </div>
                  <div className="alert-card">
                    <div className="alert-card-value">
                      {emailLists.find((l) => l.key === 'win_back')?.customers.length ?? 0}
                    </div>
                    <div className="alert-card-label">Customers due a reorder email</div>
                  </div>
                  <div className="alert-card alert-card-muted">
                    <div className="alert-card-value">—</div>
                    <div className="alert-card-label">Orders requiring attention (not tracked yet)</div>
                  </div>
                  <div className="alert-card alert-card-muted">
                    <div className="alert-card-value">—</div>
                    <div className="alert-card-label">Late/failed deliveries (not tracked yet)</div>
                  </div>
                  <div className="alert-card">
                    <div className="alert-card-value">
                      {insightsAlerts.lowSellingDishes[0]?.name || '—'}
                    </div>
                    <div className="alert-card-label">Lowest-selling dish (all-time)</div>
                  </div>
                </div>
              )}
              <button
                className="btn-primary"
                style={{ marginTop: 14 }}
                onClick={() => setAnalyticsView('product')}
              >
                View full Product Analytics report
              </button>
            </div>
          </section>
        )}

        {tab === 'insights' && analyticsView === 'product' && (
          <section>
            <div className="insights-block">
              <h2 className="insights-block-title">Product dashboard</h2>
              <p className="map-intro">
                Per-dish performance from real order data. Profit, margin, and refund % aren't
                shown — there's no cost or refund data tracked yet to compute them honestly.
              </p>
              {productDishes.length === 0 ? (
                <div className="empty-panel">No order data yet.</div>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Dish</th>
                        <th>Orders</th>
                        <th>Units sold</th>
                        <th>Revenue</th>
                        <th>Attachment rate</th>
                        <th>Repeat purchase %</th>
                        <th>First-order %</th>
                      </tr>
                    </thead>
                    <tbody>
                      {productDishes.map((d) => (
                        <tr key={d.name}>
                          <td>{d.name}</td>
                          <td className="num">{d.orders}</td>
                          <td className="num">{d.unitsSold}</td>
                          <td className="num">{money(d.revenue)}</td>
                          <td className="num">{d.attachmentRate}%</td>
                          <td className="num">
                            {d.repeatPurchasePct !== null ? `${d.repeatPurchasePct}%` : '—'}
                          </td>
                          <td className="num">
                            {d.firstOrderPct !== null ? `${d.firstOrderPct}%` : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>


            <div className="insights-block">
              <div className="insights-block-header">
                <h2 className="insights-block-title">Best-selling dishes</h2>
                <div className="segment-pills" role="tablist" aria-label="Top dishes period">
                  {(
                    [
                      { key: 'week', label: 'This week' },
                      { key: 'month', label: 'This month' },
                      { key: 'all', label: 'All time' },
                    ] as const
                  ).map((p) => (
                    <button
                      key={p.key}
                      className={`segment-pill ${topDishesPeriod === p.key ? 'segment-pill-active' : ''}`}
                      onClick={() => {
                        setTopDishesPeriod(p.key)
                        loadTopDishes(p.key)
                      }}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {loading ? (
                <div className="empty-panel">Loading…</div>
              ) : topDishes.length === 0 ? (
                <div className="empty-panel">No orders in this period yet.</div>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Dish</th>
                        <th>Quantity sold</th>
                        <th>Revenue</th>
                      </tr>
                    </thead>
                    <tbody>
                      {topDishes.slice(0, 20).map((d, i) => (
                        <tr key={d.name}>
                          <td className="num">{i + 1}</td>
                          <td>{d.name}</td>
                          <td className="num">{d.qty}</td>
                          <td className="num">{money(d.revenue)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="insights-block">
              <h2 className="insights-block-title">Frequently bought together</h2>
              <p className="map-intro">
                Dish pairs that most often appear in the same order, all-time since launch.
              </p>
              {dishPairs.length === 0 ? (
                <div className="empty-panel">Not enough order data yet.</div>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Dish A</th>
                        <th>Dish B</th>
                        <th>Times ordered together</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dishPairs.slice(0, 5).map((p) => (
                        <tr key={`${p.dishA}-${p.dishB}`}>
                          <td>{p.dishA}</td>
                          <td>{p.dishB}</td>
                          <td className="num">{p.count}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        )}

        {tab === 'ops-hub' && (
          <section>
            {!opsHub || !opsHub.nextWindow ? (
              <div className="empty-panel">
                {opsHubLoaded ? 'No upcoming delivery window found.' : 'Loading…'}
              </div>
            ) : (
              (() => {
                const cooked = opsHub.opsStatus?.dishes_cooked || []
                const packed = opsHub.opsStatus?.orders_packed || []
                const labelsPrinted = !!opsHub.opsStatus?.labels_printed
                const dispatchDone = !!opsHub.opsStatus?.dispatch_done
                const deliveriesDone = !!opsHub.opsStatus?.deliveries_done
                const timeline = opsHub.opsStatus?.timeline || []
                const tasks = opsHub.opsStatus?.tasks || []
                const driverAssignments = opsHub.opsStatus?.driver_assignments || {}

                const cookingPct = opsHub.kitchen.dishesToCook.length
                  ? Math.round((cooked.length / opsHub.kitchen.dishesToCook.length) * 100)
                  : 0
                const packingPct = opsHub.packing.totalOrders
                  ? Math.round((packed.length / opsHub.packing.totalOrders) * 100)
                  : 0
                const labelsPct = labelsPrinted ? 100 : 0
                const dispatchPct = dispatchDone ? 100 : 0
                const deliveriesPct = deliveriesDone ? 100 : 0

                const milestones = [
                  'Start cooking',
                  'Packing started',
                  'Labels printed',
                  'Driver loading',
                  'First deliveries leave',
                ]
                const loggedLabels = new Set(timeline.map((t: any) => t.label))

                return (
                  <>
                    {/* Overview */}
                    <div className="insights-block">
                      <h2 className="insights-block-title">
                        Next delivery — {opsHub.nextWindow.dayName} (w/c{' '}
                        {new Date(opsHub.nextWindow.date).toLocaleDateString('en-GB')})
                      </h2>
                      <div className="stat-grid">
                        <StatCard label="Orders" value={opsHub.overview.totalOrders} />
                        <StatCard label="Meals" value={opsHub.overview.totalMeals} />
                        <StatCard label="Revenue" value={money(opsHub.overview.revenue)} accent />
                        <StatCard
                          label="Subscription orders"
                          value={opsHub.overview.subscriptionOrders}
                        />
                        <StatCard label="PAYG orders" value={opsHub.overview.paygOrders} />
                      </div>
                    </div>

                    {/* Live progress */}
                    <div className="insights-block">
                      <h2 className="insights-block-title">Live progress</h2>
                      <div className="progress-rows">
                        {[
                          ['Cooking', cookingPct],
                          ['Packing', packingPct],
                          ['Labels', labelsPct],
                          ['Dispatch', dispatchPct],
                          ['Deliveries', deliveriesPct],
                        ].map(([label, pct]) => (
                          <div key={label as string} className="progress-row">
                            <span className="progress-row-label">{label}</span>
                            <div className="progress-row-track">
                              <div
                                className="progress-row-fill"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <span className="progress-row-pct">{pct}%</span>
                          </div>
                        ))}
                      </div>

                      <h3 className="ops-subtitle">Preparation timeline</h3>
                      <div className="timeline-list">
                        {milestones.map((label) => {
                          const entry = timeline.find((t: any) => t.label === label)
                          return (
                            <div key={label} className="timeline-row">
                              <span className={entry ? 'timeline-done' : 'timeline-pending'}>
                                {entry
                                  ? new Date(entry.completedAt).toLocaleTimeString('en-GB', {
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })
                                  : '—'}
                              </span>
                              <span className="timeline-label">{label}</span>
                              {!entry && (
                                <button
                                  className="segment-pill"
                                  onClick={() => postOpsAction('log_timeline', { label })}
                                >
                                  Mark done
                                </button>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    </div>

                    {/* Kitchen */}
                    <div className="insights-block">
                      <div className="insights-block-header">
                        <h2 className="insights-block-title">Kitchen</h2>
                        <button className="btn-primary" onClick={printKitchenSheet}>
                          Print kitchen sheet
                        </button>
                      </div>
                      <div className="table-wrap">
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>Dish</th>
                              <th>Qty needed</th>
                              <th>Cooked</th>
                            </tr>
                          </thead>
                          <tbody>
                            {opsHub.kitchen.dishesToCook.map((d: any) => (
                              <tr key={d.name}>
                                <td>{d.name}</td>
                                <td className="num">{d.qty}</td>
                                <td>
                                  <button
                                    role="switch"
                                    aria-checked={cooked.includes(d.name)}
                                    className={`menu-toggle ${cooked.includes(d.name) ? 'menu-toggle-on' : ''}`}
                                    onClick={() => postOpsAction('toggle_dish_cooked', { dish: d.name })}
                                  >
                                    <span className="menu-toggle-knob" />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      {opsHub.kitchen.ingredientsRequired.length > 0 && (
                        <>
                          <h3 className="ops-subtitle">
                            Ingredients required (approximate — standard recipe portions)
                          </h3>
                          <div className="table-wrap">
                            <table className="data-table">
                              <thead>
                                <tr>
                                  <th>Ingredient</th>
                                  <th>Amount</th>
                                </tr>
                              </thead>
                              <tbody>
                                {opsHub.kitchen.ingredientsRequired.map((i: any) => (
                                  <tr key={i.name}>
                                    <td>{i.name}</td>
                                    <td className="num">{i.kg}kg</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </>
                      )}
                      {opsHub.kitchen.dishesWithoutRecipe.length > 0 && (
                        <p className="map-intro" style={{ marginTop: 10 }}>
                          No recipe data yet for: {opsHub.kitchen.dishesWithoutRecipe.join(', ')}
                        </p>
                      )}
                    </div>

                    {/* Packing */}
                    <div className="insights-block">
                      <h2 className="insights-block-title">Packing</h2>
                      <div className="stat-grid">
                        <StatCard label="Meals packed" value={`${packed.length} / ${opsHub.packing.totalOrders}`} />
                        <StatCard
                          label="Remaining orders"
                          value={opsHub.packing.totalOrders - packed.length}
                        />
                        <StatCard label="Labels to print" value={opsHub.packing.totalOrders} />
                        <StatCard
                          label="Containers (approx., 1/meal)"
                          value={opsHub.packing.totalMeals}
                        />
                      </div>
                      <div className="toolbar" style={{ marginTop: 14 }}>
                        <button
                          className={`segment-pill ${labelsPrinted ? 'segment-pill-active' : ''}`}
                          onClick={() => postOpsAction('set_labels_printed', { value: !labelsPrinted })}
                        >
                          {labelsPrinted ? '✓ Labels printed' : 'Mark labels printed'}
                        </button>
                      </div>
                      <div className="table-wrap" style={{ marginTop: 12 }}>
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>Order</th>
                              <th>Postcode</th>
                              <th>Packed</th>
                            </tr>
                          </thead>
                          <tbody>
                            {[...opsHub.delivery.stokeOrders, ...opsHub.delivery.dpdOrders].map(
                              (o: any) => (
                                <tr key={o.id}>
                                  <td>{o.name}</td>
                                  <td>{o.postcode}</td>
                                  <td>
                                    <button
                                      role="switch"
                                      aria-checked={packed.includes(o.id)}
                                      className={`menu-toggle ${packed.includes(o.id) ? 'menu-toggle-on' : ''}`}
                                      onClick={() => postOpsAction('toggle_order_packed', { orderId: o.id })}
                                    >
                                      <span className="menu-toggle-knob" />
                                    </button>
                                  </td>
                                </tr>
                              )
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Delivery */}
                    <div className="insights-block">
                      <h2 className="insights-block-title">Delivery</h2>
                      <div className="toolbar">
                        <button
                          className={`segment-pill ${dispatchDone ? 'segment-pill-active' : ''}`}
                          onClick={() => postOpsAction('set_dispatch_done', { value: !dispatchDone })}
                        >
                          {dispatchDone ? '✓ DPD parcels dispatched' : 'Mark DPD dispatched'}
                        </button>
                        <button
                          className={`segment-pill ${deliveriesDone ? 'segment-pill-active' : ''}`}
                          onClick={() => postOpsAction('set_deliveries_done', { value: !deliveriesDone })}
                        >
                          {deliveriesDone ? '✓ Stoke deliveries out' : 'Mark Stoke deliveries out'}
                        </button>
                      </div>

                      <h3 className="ops-subtitle">
                        Stoke deliveries ({opsHub.delivery.stokeOrders.length}) — in-house
                      </h3>
                      <div className="table-wrap">
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>Customer</th>
                              <th>Postcode</th>
                              <th>Driver</th>
                            </tr>
                          </thead>
                          <tbody>
                            {opsHub.delivery.stokeOrders.map((o: any) => (
                              <tr key={o.id}>
                                <td>{o.name}</td>
                                <td>
                                  <a
                                    href={`https://maps.google.com/?q=${encodeURIComponent(o.postcode)}`}
                                    target="_blank"
                                    rel="noreferrer"
                                  >
                                    {o.postcode}
                                  </a>
                                </td>
                                <td>
                                  <input
                                    className="text-input"
                                    style={{ width: 120 }}
                                    defaultValue={driverAssignments[o.id] || ''}
                                    placeholder="Driver name"
                                    onBlur={(e) =>
                                      postOpsAction('set_driver_assignment', {
                                        orderId: o.id,
                                        driver: e.target.value,
                                      })
                                    }
                                  />
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      <h3 className="ops-subtitle">
                        DPD parcels ({opsHub.delivery.dpdOrders.length})
                      </h3>
                      <div className="table-wrap">
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>Customer</th>
                              <th>Postcode</th>
                            </tr>
                          </thead>
                          <tbody>
                            {opsHub.delivery.dpdOrders.map((o: any) => (
                              <tr key={o.id}>
                                <td>{o.name}</td>
                                <td>{o.postcode}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Tasks */}
                    <div className="insights-block">
                      <h2 className="insights-block-title">Tasks & alerts</h2>
                      <div className="alerts-grid">
                        <button
                          className="alert-card"
                          style={{ cursor: 'pointer', border: 'none', textAlign: 'left' }}
                          onClick={() => setTab('payment-issues')}
                        >
                          <div className="alert-card-value">{opsHub.tasks.failedPaymentsCount}</div>
                          <div className="alert-card-label">Failed payments →</div>
                        </button>
                        <div className="alert-card alert-card-muted">
                          <div className="alert-card-value">—</div>
                          <div className="alert-card-label">Low stock (not tracked yet)</div>
                        </div>
                      </div>

                      {opsHub.customerNotes.length > 0 && (
                        <>
                          <h3 className="ops-subtitle">Delivery instructions this window</h3>
                          <div className="table-wrap">
                            <table className="data-table">
                              <thead>
                                <tr>
                                  <th>Customer</th>
                                  <th>Instructions</th>
                                </tr>
                              </thead>
                              <tbody>
                                {opsHub.customerNotes.map((o: any) => (
                                  <tr key={o.id}>
                                    <td>{o.name}</td>
                                    <td>{o.deliveryInstructions}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </>
                      )}

                      <h3 className="ops-subtitle">Outstanding tasks</h3>
                      <div className="toolbar">
                        <input
                          className="text-input search-input"
                          placeholder="Add a task…"
                          value={newTaskText}
                          onChange={(e) => setNewTaskText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && newTaskText.trim()) {
                              postOpsAction('add_task', { text: newTaskText.trim() })
                              setNewTaskText('')
                            }
                          }}
                        />
                        <button
                          className="btn-primary"
                          onClick={() => {
                            if (newTaskText.trim()) {
                              postOpsAction('add_task', { text: newTaskText.trim() })
                              setNewTaskText('')
                            }
                          }}
                        >
                          Add
                        </button>
                      </div>
                      {tasks.length === 0 ? (
                        <div className="empty-panel">No tasks yet.</div>
                      ) : (
                        <div className="timeline-list">
                          {tasks.map((t: any) => (
                            <div key={t.id} className="timeline-row">
                              <button
                                role="switch"
                                aria-checked={t.done}
                                className={`menu-toggle ${t.done ? 'menu-toggle-on' : ''}`}
                                onClick={() => postOpsAction('toggle_task', { taskId: t.id })}
                              >
                                <span className="menu-toggle-knob" />
                              </button>
                              <span
                                className="timeline-label"
                                style={t.done ? { textDecoration: 'line-through', opacity: 0.6 } : {}}
                              >
                                {t.text}
                              </span>
                              <button
                                className="segment-pill"
                                onClick={() => postOpsAction('delete_task', { taskId: t.id })}
                              >
                                Remove
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                )
              })()
            )}
          </section>
        )}
      {resetPasswordCustomer && (
        <div
          className="pc-modal-overlay"
          onClick={() => resetPasswordStatus !== 'saving' && setResetPasswordCustomer(null)}
        >
          <div className="pc-modal" onClick={(e) => e.stopPropagation()}>
            <div className="pc-modal-header">
              <h2 className="pc-modal-title">Reset password — {resetPasswordCustomer.name}</h2>
              <button
                className="pc-modal-close"
                onClick={() => setResetPasswordCustomer(null)}
                aria-label="Close"
              >
                ×
              </button>
            </div>
            <div className="pc-modal-body">
              <div className="pc-modal-section">
                <p className="map-intro">
                  There's no way to see their current password — Supabase only ever stores a
                  one-way hash, so nobody can view it, including us. Setting a brand new one is
                  the only way to help them back in.
                </p>
                <label className="field-label">New password</label>
                <div className="pc-modal-inline-row">
                  <input
                    className="text-input"
                    style={{ flex: 1 }}
                    value={newPasswordValue}
                    onChange={(e) => setNewPasswordValue(e.target.value)}
                  />
                  <button
                    className="segment-pill"
                    onClick={() => setNewPasswordValue(generateSecurePassword())}
                  >
                    Regenerate
                  </button>
                  <button
                    className="segment-pill"
                    onClick={() => {
                      navigator.clipboard.writeText(newPasswordValue)
                      setPasswordCopied(true)
                      setTimeout(() => setPasswordCopied(false), 2000)
                    }}
                  >
                    {passwordCopied ? 'Copied!' : 'Copy'}
                  </button>
                </div>
                <p className="map-intro" style={{ marginTop: 8 }}>
                  Copy this and send it to the customer yourself (text, email, phone) — once
                  you close this window it won't be shown again.
                </p>
              </div>
              <div className="pc-modal-section">
                <button
                  className="btn-primary"
                  onClick={submitPasswordReset}
                  disabled={resetPasswordStatus === 'saving' || newPasswordValue.length < 8}
                >
                  {resetPasswordStatus === 'saving' ? 'Setting…' : 'Set new password'}
                </button>
                {resetPasswordStatus === 'done' && (
                  <p className="map-intro" style={{ marginTop: 8 }}>
                    Done — they can log in with this new password right away.
                  </p>
                )}
                {resetPasswordStatus === 'error' && resetPasswordError && (
                  <p className="error-text">{resetPasswordError}</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {editEmailCustomer && (
        <div
          className="pc-modal-overlay"
          onClick={() => editCustomerEmailStatus !== 'saving' && setEditEmailCustomer(null)}
        >
          <div className="pc-modal" onClick={(e) => e.stopPropagation()}>
            <div className="pc-modal-header">
              <h2 className="pc-modal-title">Edit email — {editEmailCustomer.name}</h2>
              <button
                className="pc-modal-close"
                onClick={() => setEditEmailCustomer(null)}
                aria-label="Close"
              >
                ×
              </button>
            </div>
            <div className="pc-modal-body">
              <div className="pc-modal-section">
                <p className="map-intro">
                  Updates both their account record and their actual login email together, so
                  they stay able to log in with the corrected address.
                </p>
                <label className="field-label">Email address</label>
                <input
                  className="text-input"
                  style={{ width: '100%' }}
                  value={editCustomerEmailValue}
                  onChange={(e) => setEditCustomerEmailValue(e.target.value)}
                />
              </div>
              <div className="pc-modal-section">
                <button
                  className="btn-primary"
                  onClick={submitCustomerEmailEdit}
                  disabled={
                    editCustomerEmailStatus === 'saving' || !editCustomerEmailValue.includes('@')
                  }
                >
                  {editCustomerEmailStatus === 'saving' ? 'Saving…' : 'Save email'}
                </button>
                {editCustomerEmailStatus === 'done' && (
                  <p className="map-intro" style={{ marginTop: 8 }}>
                    Saved — they can now log in with the new email.
                  </p>
                )}
                {editCustomerEmailStatus === 'error' && editCustomerEmailError && (
                  <p className="error-text">{editCustomerEmailError}</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {viewCustomerDetail && (
        <div className="pc-modal-overlay" onClick={() => setViewCustomerDetail(null)}>
          <div className="pc-modal" onClick={(e) => e.stopPropagation()}>
            <div className="pc-modal-header">
              <h2 className="pc-modal-title">{viewCustomerDetail.full_name || 'Customer'}</h2>
              <button
                className="pc-modal-close"
                onClick={() => setViewCustomerDetail(null)}
                aria-label="Close"
              >
                ×
              </button>
            </div>
            <div className="pc-modal-body">
              <div className="pc-modal-card">
                <div className="pc-modal-status-row" style={{ marginTop: 0, marginBottom: 10 }}>
                  <StatusBadge
                    status={viewCustomerDetail.effectiveStatus ?? viewCustomerDetail.subscription_status}
                  />
                  {(viewCustomerDetail.effectiveStatus ?? viewCustomerDetail.subscription_status) ===
                    'cancelled' &&
                    viewCustomerDetail.subscription_cancelled_at && (
                      <span className="cook-sheet-collapse-meta" style={{ marginLeft: 8 }}>
                        Cancelled{' '}
                        {new Date(viewCustomerDetail.subscription_cancelled_at).toLocaleDateString('en-GB', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    )}
                  {(viewCustomerDetail.effectiveStatus ?? viewCustomerDetail.subscription_status) ===
                    'cancelled' &&
                    viewCustomerDetail.cancellation_reason && (
                      <span className="pill pill-muted" style={{ marginLeft: 8 }}>
                        Reason: {viewCustomerDetail.cancellation_reason}
                      </span>
                    )}
                  {viewCustomerDetail.skip_next_order &&
                    (viewCustomerDetail.effectiveStatus ?? viewCustomerDetail.subscription_status) ===
                      'active' && (
                      <span
                        className="pill pill-warn"
                        style={{ marginLeft: 8 }}
                        title="They've skipped their next order — no auto-fill at this week's cutoff"
                      >
                        Skipping next
                      </span>
                    )}
                </div>
                <div className="pc-modal-customer-email">{viewCustomerDetail.email || '—'}</div>
                <div className="pc-modal-customer-email">{viewCustomerDetail.phone || '—'}</div>
              </div>

              <div className="pc-modal-card">
                <div className="pc-modal-card-label">Shipping address</div>
                <div className="pc-modal-address">
                  {viewCustomerDetail.house_number || viewCustomerDetail.street ? (
                    <>
                      {[viewCustomerDetail.house_number, viewCustomerDetail.street]
                        .filter(Boolean)
                        .join(' ')}
                      <br />
                      {viewCustomerDetail.postcode || ''}
                    </>
                  ) : (
                    '—'
                  )}
                </div>
              </div>

              <div className="pc-modal-card">
                <div className="pc-modal-card-label">Delivery plan</div>
                <div className="pc-modal-address">
                  {viewCustomerDetail.second_delivery_day ? (
                    <>
                      2x/week: {viewCustomerDetail.standing_delivery_day || '—'} ×
                      {viewCustomerDetail.standing_plan_size || '?'}, {viewCustomerDetail.second_delivery_day} ×
                      {viewCustomerDetail.second_plan_size || viewCustomerDetail.standing_plan_size || '?'}
                    </>
                  ) : viewCustomerDetail.standing_delivery_day ? (
                    <>1x/week: {viewCustomerDetail.standing_delivery_day}</>
                  ) : (
                    '—'
                  )}
                </div>
                <div className="pc-modal-inline-row" style={{ marginTop: 10 }}>
                  <button
                    className="segment-pill"
                    onClick={() => {
                      openEditDelivery(viewCustomerDetail)
                      setViewCustomerDetail(null)
                    }}
                  >
                    Edit delivery plan
                  </button>
                  <button
                    className="segment-pill"
                    disabled={skipNextLoading}
                    onClick={() => handleToggleSkipNext(viewCustomerDetail.id, !!viewCustomerDetail.skip_next_order)}
                    style={{ marginLeft: 8 }}
                  >
                    {viewCustomerDetail.skip_next_order ? 'Undo skip next delivery' : 'Skip next delivery'}
                  </button>
                </div>
              </div>

              <div className="pc-modal-card">
                <div className="pc-modal-card-label">Permanent discount</div>
                <div className="pc-modal-address">
                  {(viewCustomerDetail.permanent_discount_percent || 0) > 0
                    ? `${viewCustomerDetail.permanent_discount_percent}% off every order`
                    : 'None'}
                </div>
                <div className="pc-modal-inline-row" style={{ marginTop: 10 }}>
                  <button
                    className="segment-pill"
                    disabled={permLoading}
                    onClick={() => handleSetPermanent(viewCustomerDetail.id, 40)}
                  >
                    Always 40% off
                  </button>
                  <button
                    className="segment-pill"
                    disabled={permLoading}
                    onClick={() => handleSetPermanent(viewCustomerDetail.id, 20)}
                    style={{ marginLeft: 8 }}
                  >
                    Always 20% off
                  </button>
                  {(viewCustomerDetail.permanent_discount_percent || 0) > 0 && (
                    <button
                      className="segment-pill"
                      disabled={permLoading}
                      onClick={() => handleSetPermanent(viewCustomerDetail.id, 0)}
                      style={{ marginLeft: 8 }}
                    >
                      Remove
                    </button>
                  )}
                </div>
                {permNote && <div className="pc-modal-summary-item-meta" style={{ marginTop: 8 }}>{permNote}</div>}
              </div>

              <div className="pc-modal-card">
                <div className="pc-modal-card-label">Discount on next order</div>
                <div className="pc-modal-address">
                  {viewCustomerDetail.winback_discount_pending
                    ? '40% off'
                    : (viewCustomerDetail.bonus_discount_orders_remaining || 0) > 0
                      ? '20% off'
                      : (viewCustomerDetail.orders_completed || 0) <= 5
                        ? 'None extra (first 5 orders are 20% off)'
                        : 'None'}
                </div>
                <div className="pc-modal-inline-row" style={{ marginTop: 10 }}>
                  <button
                    className="segment-pill"
                    disabled={discountLoading}
                    onClick={() => handleSetDiscount(viewCustomerDetail.id, 40)}
                  >
                    Give 40% off
                  </button>
                  <button
                    className="segment-pill"
                    disabled={discountLoading}
                    onClick={() => handleSetDiscount(viewCustomerDetail.id, 20)}
                    style={{ marginLeft: 8 }}
                  >
                    Give 20% off
                  </button>
                  {(viewCustomerDetail.winback_discount_pending ||
                    (viewCustomerDetail.bonus_discount_orders_remaining || 0) > 0) && (
                    <button
                      className="segment-pill"
                      disabled={discountLoading}
                      onClick={() => handleSetDiscount(viewCustomerDetail.id, 0)}
                      style={{ marginLeft: 8 }}
                    >
                      Remove
                    </button>
                  )}
                </div>
                {discountNote && <div className="pc-modal-summary-item-meta" style={{ marginTop: 8 }}>{discountNote}</div>}
              </div>

              <div className="pc-modal-card">
                <div className="pc-modal-payment-row">
                  <span>Marketing emails</span>
                  <span>
                    {viewCustomerDetail.marketing_consent === true
                      ? 'Opted in'
                      : viewCustomerDetail.marketing_consent === false
                        ? 'Opted out'
                        : 'Unknown'}
                  </span>
                </div>
                <div className="pc-modal-payment-row">
                  <span>Orders</span>
                  <span>{viewCustomerDetail.orderCount}</span>
                </div>
                <div className="pc-modal-payment-row">
                  <span>Total spend</span>
                  <span>{money(viewCustomerDetail.totalSpend)}</span>
                </div>
                <div className="pc-modal-payment-row">
                  <span>Last order</span>
                  <span>
                    {viewCustomerDetail.lastOrderAt
                      ? new Date(viewCustomerDetail.lastOrderAt).toLocaleDateString('en-GB')
                      : 'Never'}
                  </span>
                </div>
                <div className="pc-modal-payment-row">
                  <span>Signed up</span>
                  <span>{new Date(viewCustomerDetail.created_at).toLocaleDateString('en-GB')}</span>
                </div>
              </div>

              <div className="pc-modal-section">
                <label className="field-label">Order history</label>
                {customerOrderHistoryLoading ? (
                  <div className="empty-panel">Loading…</div>
                ) : customerOrderHistory.length === 0 ? (
                  <div className="empty-panel">No orders yet.</div>
                ) : (
                  <div className="pc-order-list">
                    {customerOrderHistory.map((o) => {
                      const itemCount = (o.items || []).reduce(
                        (sum: number, it: any) => sum + (it.qty || 1),
                        0
                      )
                      const weekStart = o.menu_windows?.week_start_date
                        ? new Date(o.menu_windows.week_start_date).toLocaleDateString('en-GB', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })
                        : new Date(o.created_at).toLocaleDateString('en-GB', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })
                      return (
                        <div key={o.id} className="pc-order-card" style={{ cursor: 'default' }}>
                          <div className="pc-order-card-top">
                            <div style={{ flex: 1 }}>
                              <div className="pc-order-card-name">
                                #{o.order_number} — {o.delivery_day || weekStart}
                              </div>
                              <div className="pc-modal-summary-item-meta">
                                {weekStart} · {itemCount} item{itemCount === 1 ? '' : 's'}
                              </div>
                            </div>
                            <div style={{ fontWeight: 700 }}>{money(Number(o.total_amount) || 0)}</div>
                          </div>
                          <div className="pc-order-card-meta">
                            {o.cancelled ? (
                              <span className="pill pill-muted">Cancelled</span>
                            ) : (
                              <span className="pill" style={orderTypePillStyle(o.status)}>
                                {statusLabels[o.status] || o.status}
                              </span>
                            )}
                            {o.fulfilled && <span className="pill pill-muted">Delivered</span>}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>

              <div className="pc-modal-section">
                <label className="field-label">Manage this customer</label>
                <div className="pc-modal-inline-row">
                  <button
                    className="segment-pill"
                    onClick={() =>
                      openResetPassword(
                        viewCustomerDetail.id,
                        viewCustomerDetail.full_name || viewCustomerDetail.email || 'this customer'
                      )
                    }
                  >
                    Reset password
                  </button>
                  <button
                    className="segment-pill"
                    onClick={() =>
                      openEditCustomerEmail(
                        viewCustomerDetail.id,
                        viewCustomerDetail.full_name || 'this customer',
                        viewCustomerDetail.email || ''
                      )
                    }
                  >
                    Edit email
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {editDeliveryCustomer && (
        <div
          className="pc-modal-overlay"
          onClick={() => editDeliveryStatus !== 'saving' && setEditDeliveryCustomer(null)}
        >
          <div className="pc-modal" onClick={(e) => e.stopPropagation()}>
            <div className="pc-modal-header">
              <h2 className="pc-modal-title">Edit delivery plan — {editDeliveryCustomer.name}</h2>
              <button
                className="pc-modal-close"
                onClick={() => setEditDeliveryCustomer(null)}
                aria-label="Close"
              >
                ×
              </button>
            </div>
            <div className="pc-modal-body">
              <div className="pc-modal-section">
                <label className="field-label">Primary delivery day</label>
                <div className="pc-modal-inline-row">
                  <button
                    className={`segment-pill ${editDeliveryPrimaryDay === 'Sunday' ? 'segment-pill-active' : ''}`}
                    onClick={() => setEditDeliveryPrimaryDay('Sunday')}
                  >
                    Sunday
                  </button>
                  <button
                    className={`segment-pill ${editDeliveryPrimaryDay === 'Wednesday' ? 'segment-pill-active' : ''}`}
                    onClick={() => setEditDeliveryPrimaryDay('Wednesday')}
                  >
                    Wednesday
                  </button>
                </div>
              </div>
              <div className="pc-modal-section">
                <label className="field-label">Deliveries per week</label>
                <div className="pc-modal-inline-row">
                  <button
                    className={`segment-pill ${editDeliveryPerWeek === 1 ? 'segment-pill-active' : ''}`}
                    onClick={() => setEditDeliveryPerWeek(1)}
                  >
                    Once a week
                  </button>
                  <button
                    className={`segment-pill ${editDeliveryPerWeek === 2 ? 'segment-pill-active' : ''}`}
                    onClick={() => setEditDeliveryPerWeek(2)}
                  >
                    Twice a week
                  </button>
                </div>
                {editDeliveryPerWeek === 2 && (
                  <p className="map-intro" style={{ marginTop: 8 }}>
                    They'll be set up for both Sunday and Wednesday.
                  </p>
                )}
              </div>
              <div className="pc-modal-section">
                <label className="field-label">
                  {editDeliveryPerWeek === 2
                    ? `Meals on ${editDeliveryPrimaryDay}`
                    : 'Meals per delivery'}
                </label>
                <div className="pc-modal-inline-row">
                  {[4, 6, 8, 10, 12, 14, 16].map((n) => (
                    <button
                      key={n}
                      className={`segment-pill ${editDeliveryStandingSize === n ? 'segment-pill-active' : ''}`}
                      onClick={() => setEditDeliveryStandingSize(n)}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                {editDeliveryPerWeek === 2 && (
                  <>
                    <label className="field-label" style={{ marginTop: 12 }}>
                      Meals on {editDeliveryPrimaryDay === 'Sunday' ? 'Wednesday' : 'Sunday'}
                    </label>
                    <div className="pc-modal-inline-row">
                      {[4, 6, 8, 10, 12, 14, 16].map((n) => (
                        <button
                          key={n}
                          className={`segment-pill ${editDeliverySecondSize === n ? 'segment-pill-active' : ''}`}
                          onClick={() => setEditDeliverySecondSize(n)}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
              <div className="pc-modal-section">
                <button
                  className="btn-primary"
                  onClick={submitDeliveryEdit}
                  disabled={editDeliveryStatus === 'saving'}
                >
                  {editDeliveryStatus === 'saving' ? 'Saving…' : 'Save plan'}
                </button>
                {editDeliveryStatus === 'done' && (
                  <p className="map-intro" style={{ marginTop: 8 }}>
                    Saved.
                  </p>
                )}
                {editDeliveryStatus === 'error' && editDeliveryError && (
                  <p className="error-text">{editDeliveryError}</p>
                )}
              </div>
              <div className="pc-modal-section" style={{ borderTop: '1px solid #e5e1d8', paddingTop: 16 }}>
                <label className="field-label">Their next order</label>
                <div className="pc-modal-inline-row">
                  <button
                    className="segment-pill"
                    disabled={cancelNextOrderStatus === 'cancelling'}
                    onClick={() => {
                      if (
                        window.confirm(
                          `Cancel ${editDeliveryCustomer.name}'s next upcoming order? It stays on record but drops out of cook sheets and labels. Their delivery plan above is unaffected — they'll be ordered for as normal from the following week.`
                        )
                      )
                        cancelNextOrder()
                    }}
                  >
                    {cancelNextOrderStatus === 'cancelling' ? 'Cancelling…' : 'Cancel next order'}
                  </button>
                </div>
                {cancelNextOrderStatus === 'done' && cancelNextOrderResult && (
                  <p className="map-intro" style={{ marginTop: 8 }}>
                    {cancelNextOrderResult}
                  </p>
                )}
                {cancelNextOrderStatus === 'error' && cancelNextOrderResult && (
                  <p className="error-text">{cancelNextOrderResult}</p>
                )}
              </div>
              <div className="pc-modal-section" style={{ borderTop: '1px solid #e5e1d8', paddingTop: 16 }}>
                <label className="field-label">Whole subscription</label>
                <div className="pc-modal-inline-row">
                  <button
                    className="segment-pill"
                    style={{ borderColor: '#c0392b', color: '#c0392b' }}
                    disabled={cancelSubscriptionStatus === 'cancelling'}
                    onClick={() => {
                      if (
                        window.confirm(
                          `Cancel ${editDeliveryCustomer.name}'s whole subscription? This stops all future orders and auto-fill for them — it stays cancelled until they reactivate it themselves from their dashboard.`
                        )
                      )
                        cancelSubscription()
                    }}
                  >
                    {cancelSubscriptionStatus === 'cancelling' ? 'Cancelling…' : 'Cancel subscription'}
                  </button>
                </div>
                {cancelSubscriptionStatus === 'done' && cancelSubscriptionResult && (
                  <p className="map-intro" style={{ marginTop: 8 }}>
                    {cancelSubscriptionResult}
                  </p>
                )}
                {cancelSubscriptionStatus === 'error' && cancelSubscriptionResult && (
                  <p className="error-text">{cancelSubscriptionResult}</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {selectedOrderId && (
        <div className="pc-modal-overlay" onClick={closeOrderDetail}>
          <div className="pc-modal" onClick={(e) => e.stopPropagation()}>
            <div className="pc-modal-header">
              <h2 className="pc-modal-title">
                {orderDetail?.order?.order_number ? `Order #PC-${orderDetail.order.order_number}` : 'Order detail'}
              </h2>
              <button className="pc-modal-close" onClick={closeOrderDetail} aria-label="Close">
                ×
              </button>
            </div>

            {orderDetailLoading || !orderDetail ? (
              <div className="empty-panel">Loading…</div>
            ) : (
              <div className="pc-modal-body">
                <div className="pc-modal-card">
                  <div className="pc-modal-status-row" style={{ marginTop: 0, marginBottom: 10 }}>
                    {orderDetail.order.cancelled ? (
                      <span className="pill pill-danger">Cancelled</span>
                    ) : orderDetail.order.fulfilled ? (
                      <span className="pill pill-active">Fulfilled</span>
                    ) : (
                      <span className="pill pill-muted">Unfulfilled</span>
                    )}
                  </div>
                  <div className="pc-modal-customer-name">{orderDetail.customerName}</div>
                  {orderDetail.customerEmail && (
                    <div className="pc-modal-customer-email">{orderDetail.customerEmail}</div>
                  )}
                  {orderDetail.order.ship_phone && (
                    <div className="pc-modal-customer-email">{orderDetail.order.ship_phone}</div>
                  )}
                </div>

                {orderDetail.addressIssue && (
                  <div
                    className="pc-modal-card"
                    style={{ background: '#fef3f2', border: '1px solid #d92d20', color: '#b42318' }}
                  >
                    <strong>{orderDetail.addressIssue}.</strong>{' '}
                    We couldn&apos;t find it on the customer&apos;s account or in Stripe. Add it below if you know it, or
                    contact the customer before this goes out.
                  </div>
                )}

                {(orderDetail.order.ship_house_number || orderDetail.order.ship_street || orderDetail.order.ship_postcode || orderDetail.addressIssue) && (
                  <div className="pc-modal-card">
                    <div className="pc-modal-card-label" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span>Shipping address</span>
                      {!addrEdit && (
                        <button
                          className="segment-pill"
                          onClick={() =>
                            setAddrEdit({
                              house: orderDetail.order.ship_house_number || '',
                              street: orderDetail.order.ship_street || '',
                              postcode: orderDetail.order.ship_postcode || '',
                              future: true,
                            })
                          }
                        >
                          Edit
                        </button>
                      )}
                    </div>
                    {addrEdit && (
                      <div style={{ display: 'grid', gap: 8, marginTop: 8 }}>
                        <input placeholder="House number / name" value={addrEdit.house} onChange={(e) => setAddrEdit({ ...addrEdit, house: e.target.value })} style={{ padding: 10, borderRadius: 8, border: '1px solid #ccc', fontSize: 16 }} />
                        <input placeholder="Street" value={addrEdit.street} onChange={(e) => setAddrEdit({ ...addrEdit, street: e.target.value })} style={{ padding: 10, borderRadius: 8, border: '1px solid #ccc', fontSize: 16 }} />
                        <input placeholder="Postcode" value={addrEdit.postcode} onChange={(e) => setAddrEdit({ ...addrEdit, postcode: e.target.value.toUpperCase() })} style={{ padding: 10, borderRadius: 8, border: '1px solid #ccc', fontSize: 16 }} />
                        <label style={{ fontSize: 14, display: 'flex', gap: 8, alignItems: 'center' }}>
                          <input type="checkbox" checked={addrEdit.future} onChange={(e) => setAddrEdit({ ...addrEdit, future: e.target.checked })} />
                          Use this for their future orders too
                        </label>
                        {orderActionError && <div style={{ color: '#b42318', fontSize: 14 }}>{orderActionError}</div>}
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button
                            className="segment-pill"
                            disabled={orderActionStatus === 'saving'}
                            onClick={async () => {
                              const ok = await orderDetailAction('set_address', {
                                house_number: addrEdit.house,
                                street: addrEdit.street,
                                postcode: addrEdit.postcode,
                                future: addrEdit.future,
                              })
                              if (ok) setAddrEdit(null)
                            }}
                          >
                            {orderActionStatus === 'saving' ? 'Saving…' : 'Save address'}
                          </button>
                          <button className="segment-pill" onClick={() => setAddrEdit(null)}>Cancel</button>
                        </div>
                      </div>
                    )}
                    <div className="pc-modal-address">
                      {[orderDetail.order.ship_house_number, orderDetail.order.ship_street]
                        .filter(Boolean)
                        .join(' ')}
                      {orderDetail.order.ship_postcode && (
                        <>
                          <br />
                          {orderDetail.order.ship_postcode}
                        </>
                      )}
                    </div>
                  </div>
                )}

                <div className="pc-modal-card">
                  <div className="pc-modal-inline-row" style={{ justifyContent: 'space-between', marginBottom: 4 }}>
                    <div className="pc-modal-card-label" style={{ marginBottom: 0 }}>
                      {orderDetail.order.delivery_day || 'Delivery'} delivery
                      {orderDetail.order.menu_windows?.week_start_date && (
                        <span className="cook-sheet-collapse-meta" style={{ marginLeft: 8 }}>
                          {new Date(orderDetail.order.menu_windows.week_start_date).toLocaleDateString('en-GB')}
                        </span>
                      )}
                    </div>
                    <button className="segment-pill" onClick={() => setItemsEditMode((v) => !v)}>
                      {itemsEditMode ? 'Cancel' : 'Edit'}
                    </button>
                  </div>
                  {itemsEditMode ? (
                    <>
                      {(orderDetail?.windowMenuItems?.length ?? 0) === 0 && (
                        <p className="map-intro">
                          No menu on file for that delivery date — type item names by hand.
                        </p>
                      )}
                      {(() => {
                        if (!orderDetail?.windowMenuItems?.length) return null
                        let paidSum = 0
                        let menuSum = 0
                        for (const line of editingItems) {
                          const lineMenu = orderDetail.windowMenuItems.find((m: any) => m.name === line.name)
                          if (lineMenu && line.qty > 0 && !lineMenu.discount_exempt) {
                            paidSum += line.price * line.qty
                            menuSum += lineMenu.price * line.qty
                          }
                        }
                        if (menuSum === 0) return null
                        let rate = paidSum / menuSum
                        rate = rate < 0.55 ? 0.5 : rate < 0.7 ? 0.6 : rate < 0.9 ? 0.8 : 1
                        if (rate === 1) return null
                        return (
                          <p className="map-intro">
                            This order's at {Math.round((1 - rate) * 100)}% off — picking an item from
                            the dropdown below applies that same rate automatically.
                          </p>
                        )
                      })()}
                      {editingItems.map((item, idx) => (
                        <div key={idx} className="pc-modal-item-row">
                          {orderDetail?.windowMenuItems?.length ? (
                            <select
                              className="text-input"
                              style={{ flex: 1 }}
                              value={
                                orderDetail.windowMenuItems.some((m: any) => m.name === item.name)
                                  ? item.name
                                  : item.name === 'Delivery'
                                    ? 'Delivery'
                                    : '__custom__'
                              }
                              onChange={(e) => {
                                const next = [...editingItems]
                                if (e.target.value === '__custom__') {
                                  next[idx] = { ...next[idx], name: '' }
                                } else if (e.target.value === 'Delivery') {
                                  next[idx] = { ...next[idx], name: 'Delivery' }
                                } else {
                                  const menuItem = orderDetail.windowMenuItems.find(
                                    (m: any) => m.name === e.target.value
                                  )
                                  // Infer this order's discount rate from its
                                  // OTHER existing lines (paid price vs full
                                  // menu price), the same way the customer's
                                  // own self-service edit-order does — so
                                  // swapping/adding an item here never
                                  // silently charges someone full price on an
                                  // otherwise-discounted order.
                                  let paidSum = 0
                                  let menuSum = 0
                                  for (const line of editingItems) {
                                    const lineMenu = orderDetail.windowMenuItems.find(
                                      (m: any) => m.name === line.name
                                    )
                                    if (lineMenu && line.qty > 0 && !lineMenu.discount_exempt) {
                                      paidSum += line.price * line.qty
                                      menuSum += lineMenu.price * line.qty
                                    }
                                  }
                                  let rate = menuSum > 0 ? paidSum / menuSum : 1
                                  rate = rate < 0.55 ? 0.5 : rate < 0.7 ? 0.6 : rate < 0.9 ? 0.8 : 1
                                  const price = menuItem?.discount_exempt
                                    ? menuItem.price
                                    : menuItem
                                      ? Math.round(menuItem.price * rate * 100) / 100
                                      : next[idx].price
                                  next[idx] = {
                                    ...next[idx],
                                    name: e.target.value,
                                    price,
                                  }
                                }
                                setEditingItems(next)
                              }}
                            >
                              <option value="__custom__">Type manually…</option>
                              <option value="Delivery">Delivery</option>
                              {orderDetail.windowMenuItems.map((m: any) => (
                                <option key={m.name} value={m.name}>
                                  {m.name} — £{m.price.toFixed(2)}
                                </option>
                              ))}
                            </select>
                          ) : null}
                          {(!orderDetail?.windowMenuItems?.length ||
                            !(
                              orderDetail.windowMenuItems.some((m: any) => m.name === item.name) ||
                              item.name === 'Delivery'
                            )) && (
                            <input
                              className="text-input"
                              style={{ flex: 1 }}
                              placeholder="Item name"
                              value={item.name}
                              onChange={(e) => {
                                const next = [...editingItems]
                                next[idx] = { ...next[idx], name: e.target.value }
                                setEditingItems(next)
                              }}
                            />
                          )}
                          <input
                            type="number"
                            className="text-input"
                            style={{ width: 70 }}
                            value={item.qty}
                            onChange={(e) => {
                              const next = [...editingItems]
                              next[idx] = { ...next[idx], qty: Number(e.target.value) }
                              setEditingItems(next)
                            }}
                          />
                          <input
                            type="number"
                            step="0.01"
                            className="text-input"
                            style={{ width: 90 }}
                            value={item.price}
                            onChange={(e) => {
                              const next = [...editingItems]
                              next[idx] = { ...next[idx], price: Number(e.target.value) }
                              setEditingItems(next)
                            }}
                          />
                          <button
                            className="segment-pill"
                            onClick={() => setEditingItems(editingItems.filter((_, i) => i !== idx))}
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                      <div className="pc-modal-inline-row" style={{ marginTop: 8 }}>
                        <button
                          className="segment-pill"
                          onClick={() =>
                            setEditingItems([...editingItems, { name: '', price: 0, qty: 1 }])
                          }
                        >
                          + Add item
                        </button>
                        <button
                          className="btn-primary"
                          onClick={saveEditedItems}
                          disabled={orderActionStatus === 'saving'}
                        >
                          Save items
                        </button>
                      </div>
                      <p className="map-intro" style={{ marginTop: 8 }}>
                        Editing items updates your records only — it does not automatically
                        charge or refund the difference in Stripe.
                      </p>
                    </>
                  ) : (
                    <>
                      {(orderDetail.order.items || [])
                        .filter((it: any) => it.name && it.name !== 'Delivery')
                        .map((it: any, idx: number) => {
                          const menuItem = orderDetail.windowMenuItems?.find((m: any) => m.name === it.name)
                          return (
                            <div key={idx} className="pc-modal-summary-item-row">
                              {menuItem?.image_url ? (
                                <img src={menuItem.image_url} alt={it.name} className="pc-modal-item-thumb" />
                              ) : (
                                <div className="pc-modal-item-thumb pc-modal-item-thumb-placeholder" />
                              )}
                              <div style={{ flex: 1 }}>
                                <div className="pc-modal-summary-item-name">{it.name}</div>
                                <div className="pc-modal-summary-item-meta">
                                  {it.qty} × £{Number(it.price || 0).toFixed(2)}
                                </div>
                              </div>
                              <div className="pc-modal-summary-item-total">
                                £{(Number(it.price || 0) * Number(it.qty || 1)).toFixed(2)}
                              </div>
                            </div>
                          )
                        })}
                      {(() => {
                        const items = orderDetail.order.items || []
                        const deliveryLine = items.find((it: any) => it.name === 'Delivery')
                        const subtotal = items
                          .filter((it: any) => it.name && it.name !== 'Delivery')
                          .reduce((s: number, it: any) => s + Number(it.price || 0) * Number(it.qty || 1), 0)
                        const deliveryFee = deliveryLine ? Number(deliveryLine.price || 0) : 0
                        return (
                          <div className="pc-modal-payment-summary">
                            <div className="pc-modal-payment-row">
                              <span>Subtotal</span>
                              <span>£{subtotal.toFixed(2)}</span>
                            </div>
                            {deliveryLine && (
                              <div className="pc-modal-payment-row">
                                <span>Delivery</span>
                                <span>£{deliveryFee.toFixed(2)}</span>
                              </div>
                            )}
                            <div className="pc-modal-payment-row pc-modal-payment-total">
                              <span>Total</span>
                              <span>£{Number(orderDetail.order.total_amount || 0).toFixed(2)}</span>
                            </div>
                          </div>
                        )
                      })()}
                    </>
                  )}
                </div>

                <div className="pc-modal-section" style={{ borderTop: '1px solid #e3e3e3', paddingTop: 18 }}>
                  <label className="field-label">Manage this order</label>
                </div>

                <div className="pc-modal-section">
                  <div className="pc-modal-inline-row">
                    <button
                      className="btn-primary"
                      onClick={() =>
                        orderDetailAction('set_fulfilled', { value: !orderDetail.order.fulfilled })
                      }
                      disabled={orderActionStatus === 'saving'}
                    >
                      {orderDetail.order.fulfilled ? 'Mark unfulfilled' : 'Mark fulfilled'}
                    </button>
                    <button
                      className="segment-pill"
                      onClick={() =>
                        orderDetailAction('set_cancelled', { value: !orderDetail.order.cancelled })
                      }
                      disabled={orderActionStatus === 'saving'}
                    >
                      {orderDetail.order.cancelled ? 'Reinstate order' : 'Cancel order'}
                    </button>
                  </div>
                </div>

                <div className="pc-modal-section">
                  <label className="field-label">
                    Move to another delivery date
                    {orderDetail.order.menu_windows?.week_start_date && (
                      <span className="cook-sheet-collapse-meta" style={{ marginLeft: 8 }}>
                        currently {orderDetail.order.delivery_day}{' '}
                        {new Date(orderDetail.order.menu_windows.week_start_date).toLocaleDateString('en-GB')}
                      </span>
                    )}
                  </label>
                  <div className="pc-modal-inline-row">
                    <select
                      className="text-input"
                      style={{ minWidth: 220 }}
                      value={moveWindowId}
                      onChange={(e) => {
                        setMoveWindowId(e.target.value)
                        setMoveResult(null)
                        setMoveError(null)
                      }}
                    >
                      <option value="">Choose delivery date…</option>
                      <optgroup label="Upcoming">
                        {redoWindows.map((w) => (
                          <option key={w.id} value={w.id}>
                            {w.delivery_day} — {new Date(w.week_start_date).toLocaleDateString('en-GB')}
                          </option>
                        ))}
                      </optgroup>
                      {pastWindows.length > 0 && (
                        <optgroup label="Earlier dates">
                          {pastWindows.map((w) => (
                            <option key={w.id} value={w.id}>
                              {w.delivery_day} — {new Date(w.week_start_date).toLocaleDateString('en-GB')}
                            </option>
                          ))}
                        </optgroup>
                      )}
                    </select>
                    <button
                      className="segment-pill"
                      disabled={!moveWindowId || moveStatus === 'saving'}
                      onClick={moveOrderToWindow}
                    >
                      {moveStatus === 'saving' ? 'Moving…' : 'Move order'}
                    </button>
                  </div>
                  {pastWindows.some((w) => w.id === moveWindowId) && (
                    <p className="map-intro">
                      That date has already passed — the order will appear on that day's cook sheet and
                      packing slips, not on an upcoming one.
                    </p>
                  )}
                  {moveError && <p className="pc-error-text">{moveError}</p>}
                  {moveResult && <p className="map-intro">{moveResult}</p>}
                </div>
                <div className="pc-modal-section">
                  <label className="field-label">Redo / resend this order</label>
                  <p className="map-intro">£0 copy into the date you pick — no charge, no account link.</p>
                  <div className="pc-modal-inline-row" style={{ flexWrap: 'wrap' }}>
                    {(orderDetail.order.items || [])
                      .filter((it: any) => it.name && it.name !== 'Delivery')
                      .map((it: any) => (
                        <label key={it.name} className="segment-pill" style={{ cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            style={{ marginRight: 6 }}
                            checked={redoItemNames.includes(it.name)}
                            onChange={() =>
                              setRedoItemNames((prev) =>
                                prev.includes(it.name)
                                  ? prev.filter((n) => n !== it.name)
                                  : [...prev, it.name]
                              )
                            }
                          />
                          {it.qty}× {it.name}
                        </label>
                      ))}
                  </div>
                  <div className="pc-modal-inline-row" style={{ marginTop: 10 }}>
                    <button
                      className="segment-pill"
                      onClick={() =>
                        setRedoItemNames(
                          (orderDetail.order.items || [])
                            .filter((it: any) => it.name && it.name !== 'Delivery')
                            .map((it: any) => it.name)
                        )
                      }
                    >
                      Select all
                    </button>
                    <select
                      className="text-input"
                      style={{ minWidth: 220 }}
                      value={redoWindowId}
                      onChange={(e) => setRedoWindowId(e.target.value)}
                    >
                      <option value="">Choose delivery date…</option>
                      {redoWindows.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.delivery_day} — {new Date(w.week_start_date).toLocaleDateString('en-GB')}
                        </option>
                      ))}
                    </select>
                    <button
                      className="btn-primary"
                      onClick={createRedoOrder}
                      disabled={
                        redoStatus === 'saving' || !redoWindowId || redoItemNames.length === 0
                      }
                    >
                      {redoStatus === 'saving' ? 'Creating…' : 'Create redo order'}
                    </button>
                  </div>
                  {redoError && <p className="pc-error-text">{redoError}</p>}
                  {redoResult && (
                    <p className="map-intro" style={{ marginTop: 6 }}>
                      ✅ {redoResult}
                    </p>
                  )}
                </div>

                <div className="pc-modal-section">
                  <label className="field-label">Customer email</label>
                  <p className="map-intro">
                    Fixes a typo'd email so this customer actually receives future emails — also
                    updates their account login email if this order belongs to one.
                  </p>
                  <div className="pc-modal-inline-row">
                    <input
                      className="text-input"
                      style={{ flex: 1 }}
                      value={editEmailInput}
                      onChange={(e) => setEditEmailInput(e.target.value)}
                    />
                    <button
                      className="btn-primary"
                      onClick={() => orderDetailAction('update_email', { email: editEmailInput })}
                      disabled={orderActionStatus === 'saving' || !editEmailInput}
                    >
                      {orderActionStatus === 'saving' ? 'Saving…' : 'Save'}
                    </button>
                  </div>
                </div>

                <div className="pc-modal-section">
                  <label className="field-label">DPD Shipment</label>
                  {orderDetail.order.dpd_shipment_id ? (
                    <>
                      <p className="map-intro">
                        Shipment created — consignment {orderDetail.order.dpd_consignment_number}
                      </p>
                      <button
                        className="btn-primary"
                        onClick={getDpdLabelAction}
                        disabled={dpdLabelStatus === 'loading'}
                      >
                        {dpdLabelStatus === 'loading' ? 'Loading…' : 'Get label'}
                      </button>
                      {dpdLabelStatus === 'error' && dpdLabelError && (
                        <p className="error-text">{dpdLabelError}</p>
                      )}
                      {dpdLabelHtml && (
                        <div style={{ marginTop: 12 }}>
                          <iframe
                            title="DPD Label"
                            srcDoc={dpdLabelHtml}
                            style={{ width: '100%', height: 400, border: '1px solid #e8e0d0' }}
                          />
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      <p className="map-intro">
                        Creates a REAL shipment through DPD's Live system — this is a genuine,
                        billable booking DPD will collect and deliver, not a test. Only use this
                        once you're ready for an actual real-world shipment.
                      </p>
                      <button
                        className="pc-delete-btn"
                        onClick={() => {
                          if (
                            window.confirm(
                              'This creates a REAL DPD shipment that will be collected and billed. Continue?'
                            )
                          ) {
                            createDpdShipmentAction()
                          }
                        }}
                        disabled={dpdShipmentStatus === 'creating'}
                      >
                        {dpdShipmentStatus === 'creating' ? 'Creating…' : 'Create real DPD shipment'}
                      </button>
                      {dpdShipmentStatus === 'error' && dpdShipmentError && (
                        <p className="error-text">{dpdShipmentError}</p>
                      )}
                    </>
                  )}
                </div>

                <div className="pc-modal-section">
                  <label className="field-label">Resend email</label>
                  <p className="map-intro">
                    For when a customer says they never got their confirmation — sends the real
                    email again with this order's actual details.
                  </p>
                  <div className="pc-modal-inline-row">
                    <select
                      className="text-input"
                      value={resendEmailType}
                      onChange={(e) => setResendEmailType(e.target.value as any)}
                    >
                      <option value="confirmation">Order confirmation</option>
                      <option value="fulfilled">Order fulfilled</option>
                    </select>
                    <button
                      className="btn-primary"
                      onClick={resendOrderEmail}
                      disabled={resendEmailStatus === 'sending'}
                    >
                      {resendEmailStatus === 'sending' ? 'Sending…' : 'Send'}
                    </button>
                  </div>
                  {resendEmailStatus === 'done' && (
                    <p className="map-intro" style={{ marginTop: 8 }}>
                      Sent.
                    </p>
                  )}
                  {resendEmailStatus === 'error' && resendEmailError && (
                    <p className="error-text">{resendEmailError}</p>
                  )}
                </div>

                <div className="pc-modal-section">
                  <label className="field-label">Charge additional amount</label>
                  {orderDetail.canCharge ? (
                    <div className="pc-modal-inline-row">
                      <input
                        type="number"
                        step="0.01"
                        className="text-input"
                        placeholder="£0.00"
                        value={chargeAmountInput}
                        onChange={(e) => setChargeAmountInput(e.target.value)}
                      />
                      <button
                        className="btn-primary"
                        disabled={orderActionStatus === 'saving' || !chargeAmountInput}
                        onClick={() =>
                          orderDetailAction('charge_additional', {
                            amount: Number(chargeAmountInput),
                          })
                        }
                      >
                        Charge card on file
                      </button>
                    </div>
                  ) : (
                    <div className="empty-panel">
                      No saved card on file for this customer — this order can't be charged
                      further from here.
                    </div>
                  )}
                </div>

                <div className="pc-modal-section" style={{ borderTop: '1px solid #e3e3e3', paddingTop: 18 }}>
                  <label className="field-label">Danger zone</label>
                  <p className="map-intro">
                    Permanently deletes this order record — use this for test/junk data only.
                    This cannot be undone. For a real customer's order, use "Cancel order"
                    above instead, which keeps the record but excludes it from cook sheets.
                  </p>
                  <button
                    className="pc-delete-btn"
                    disabled={orderActionStatus === 'saving'}
                    onClick={() => {
                      if (
                        window.confirm(
                          'Permanently delete this order? This cannot be undone.'
                        )
                      ) {
                        deleteOrder(selectedOrderId!)
                      }
                    }}
                  >
                    Delete this order permanently
                  </button>
                </div>

                {orderActionError && <p className="error-text">{orderActionError}</p>}
              </div>
            )}
          </div>
        </div>
      )}

      </main>
      </div>
      <Styles />
    </div>
  )
}

function StatCard({
  label,
  value,
  accent,
}: {
  label: string
  value: string | number
  accent?: boolean
}) {
  return (
    <div className={`stat-card ${accent ? 'stat-card-accent' : ''}`}>
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
    </div>
  )
}

function Styles() {
  return (
    <style jsx global>{`
      .pc-modal-overlay {
        position: fixed;
        inset: 0;
        background: rgba(0, 0, 0, 0.5);
        z-index: 2000;
        display: flex;
        align-items: flex-start;
        justify-content: center;
        padding: 40px 16px;
        overflow-y: auto;
      }
      .pc-modal {
        background: #ffffff;
        border-radius: 12px;
        width: 100%;
        max-width: 620px;
        box-shadow: 0 24px 64px rgba(0, 0, 0, 0.25);
      }
      .pc-modal-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 18px 22px;
        border-bottom: 1px solid #e3e3e3;
      }
      .pc-modal-title {
        font-size: 17px;
        font-weight: 700;
        color: #202223;
        margin: 0;
      }
      .pc-modal-close {
        background: none;
        border: none;
        font-size: 22px;
        line-height: 1;
        cursor: pointer;
        color: #6d7175;
        padding: 4px;
      }
      .pc-modal-body {
        padding: 20px 22px 24px;
        display: flex;
        flex-direction: column;
        gap: 14px;
      }
      .pc-modal-section {
        border-bottom: 1px solid #f1f1f1;
        padding-bottom: 18px;
      }
      .pc-modal-section:last-child {
        border-bottom: none;
        padding-bottom: 0;
      }
      .pc-modal-customer-name {
        font-size: 16px;
        font-weight: 700;
        color: #202223;
      }
      .pc-modal-customer-email {
        font-size: 13px;
        color: #6d7175;
        margin-top: 2px;
      }
      .pc-modal-status-row {
        margin-top: 10px;
      }
      .pc-modal-inline-row {
        display: flex;
        gap: 8px;
        align-items: center;
        flex-wrap: wrap;
      }
      .pc-modal-item-row {
        display: flex;
        gap: 8px;
        align-items: center;
        margin-bottom: 8px;
      }
      .pc-modal-card {
        background: #fafbfb;
        border: 1px solid #e3e3e3;
        border-radius: 8px;
        padding: 14px 16px;
      }
      .pc-modal-card-label {
        font-size: 12px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: #6d7175;
        margin-bottom: 10px;
      }
      .pc-modal-address {
        font-size: 14px;
        color: #202223;
        line-height: 1.6;
      }
      .pc-modal-summary-item-row {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 8px 0;
        border-bottom: 1px solid #eeeeee;
      }
      .pc-modal-summary-item-row:last-of-type {
        border-bottom: none;
      }
      .pc-modal-item-thumb {
        width: 40px;
        height: 40px;
        border-radius: 6px;
        object-fit: cover;
        flex-shrink: 0;
        background: #e3e3e3;
      }
      .pc-modal-item-thumb-placeholder {
        display: block;
      }
      .pc-modal-summary-item-name {
        font-size: 14px;
        font-weight: 600;
        color: #202223;
      }
      .pc-modal-summary-item-meta {
        font-size: 12px;
        color: #6d7175;
        margin-top: 2px;
      }
      .pc-modal-summary-item-total {
        font-size: 14px;
        font-weight: 600;
        color: #202223;
        white-space: nowrap;
      }
      .pc-modal-payment-summary {
        margin-top: 10px;
        padding-top: 10px;
        border-top: 1px solid #e3e3e3;
      }
      .pc-modal-payment-row {
        display: flex;
        justify-content: space-between;
        font-size: 13px;
        color: #6d7175;
        padding: 3px 0;
      }
      .pc-modal-payment-total {
        font-size: 15px;
        font-weight: 700;
        color: #202223;
        margin-top: 4px;
      }

      .pc-admin-root {
        /* Remaps the brand colors this whole file already references (via
           var(--pc-x, #fallback)) to a neutral, Shopify-like palette —
           one change here instead of touching hundreds of individual
           rules. Sidebar/topbar have their own explicit overrides below
           since they need a genuinely different treatment (light sidebar,
           near-black top bar) rather than just following this remap. */
        --pc-green: #202223;
        --pc-green-mid: #6d7175;
        --pc-green-light: #8c9196;
        --pc-cream: #f6f6f7;
        --pc-cream-dark: #e3e3e3;
        --pc-gold: #008060;
        --pc-gold-light: #c9f0e2;
        --pc-gold-dark: #006e52;
        --pc-white: #ffffff;
        min-height: 100vh;
        font-family: var(--font-montserrat), system-ui, sans-serif;
      }

      .pc-topbar {
        position: sticky;
        top: 0;
        z-index: 1000;
        height: 56px;
        background: #1a1a1a;
        display: flex;
        align-items: center;
        gap: 16px;
        padding: 0 16px;
      }
      .pc-topbar-left {
        display: flex;
        align-items: center;
        min-width: 160px;
      }
      .pc-topbar-logo {
        color: #ffffff;
        font-weight: 700;
        font-size: 15px;
        letter-spacing: -0.01em;
      }
      .pc-topbar-refresh {
        font-size: 13px;
        margin-left: 2px;
        line-height: 1;
      }
      .pc-topbar-refresh:disabled {
        opacity: 0.6;
        cursor: default;
      }
      .pc-refresh-spin {
        display: inline-block;
        animation: pc-refresh-spin 0.9s linear infinite;
      }
      @keyframes pc-refresh-spin {
        from {
          transform: rotate(0deg);
        }
        to {
          transform: rotate(360deg);
        }
      }
      .pc-topbar-hamburger {
        display: none;
        background: none;
        border: none;
        color: #ffffff;
        font-size: 18px;
        cursor: pointer;
        padding: 4px 8px 4px 0;
        line-height: 1;
      }
      .pc-topbar-search {
        flex: 1;
        max-width: 640px;
        margin: 0 auto;
        display: flex;
        align-items: center;
        background: rgba(255, 255, 255, 0.08);
        border-radius: 8px;
        padding: 0 12px;
        height: 36px;
      }
      .pc-topbar-search-input {
        flex: 1;
        background: none;
        border: none;
        color: #ffffff;
        font-size: 13px;
        font-family: inherit;
        outline: none;
      }
      .pc-topbar-search-input::placeholder {
        color: rgba(255, 255, 255, 0.5);
      }
      .pc-topbar-search-kbd {
        color: rgba(255, 255, 255, 0.45);
        font-size: 11px;
        border: 1px solid rgba(255, 255, 255, 0.25);
        border-radius: 4px;
        padding: 1px 5px;
        font-family: inherit;
      }
      .pc-topbar-right {
        display: flex;
        align-items: center;
        gap: 12px;
        min-width: 160px;
        justify-content: flex-end;
      }
      .pc-topbar-notif-wrap {
        position: relative;
      }
      .pc-topbar-icon-btn {
        position: relative;
        background: none;
        border: none;
        color: #ffffff;
        font-size: 16px;
        cursor: pointer;
        padding: 6px;
        border-radius: 6px;
        line-height: 1;
      }
      .pc-topbar-icon-btn:hover {
        background: rgba(255, 255, 255, 0.1);
      }
      .pc-topbar-badge {
        position: absolute;
        top: 0;
        right: 0;
        background: #d82c0d;
        color: #fff;
        font-size: 9px;
        font-weight: 700;
        border-radius: 999px;
        min-width: 14px;
        height: 14px;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 0 3px;
      }
      .pc-topbar-notif-dropdown {
        position: absolute;
        top: calc(100% + 8px);
        right: 0;
        background: #ffffff;
        color: #202223;
        border-radius: 8px;
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.18);
        min-width: 240px;
        overflow: hidden;
        z-index: 1001;
      }
      .pc-topbar-notif-item {
        display: block;
        width: 100%;
        text-align: left;
        background: none;
        border: none;
        padding: 12px 14px;
        font-size: 13px;
        font-weight: 600;
        color: #d82c0d;
        cursor: pointer;
      }
      .pc-topbar-notif-item:hover {
        background: #f6f6f7;
      }
      .pc-topbar-notif-empty {
        padding: 14px;
        font-size: 13px;
        color: #6d7175;
      }
      .pc-topbar-store-pill {
        background: rgba(255, 255, 255, 0.1);
        color: #ffffff;
        font-size: 12px;
        font-weight: 600;
        padding: 6px 12px;
        border-radius: 999px;
      }

      .pc-admin-shell {
        min-height: calc(100vh - 56px);
        display: flex;
        background: var(--pc-cream, #f5f2ec);
        color: var(--pc-green, #2d3510);
        font-family: var(--font-montserrat), system-ui, sans-serif;
        overflow-x: hidden;
        max-width: 100vw;
      }

      .pc-admin-center {
        align-items: center;
        justify-content: center;
      }

      .pc-admin-loading {
        font-size: 15px;
        color: var(--pc-green-mid, #3a4516);
      }

      /* Login */
      .login-card {
        width: 360px;
        max-width: calc(100vw - 48px);
        background: var(--pc-white, #faf8f4);
        border: 1px solid var(--pc-cream-dark, #ede8de);
        border-radius: 14px;
        padding: 40px 36px;
        box-shadow: 0 12px 40px rgba(45, 53, 16, 0.08);
      }
      .login-eyebrow {
        font-size: 11px;
        letter-spacing: 0.14em;
        text-transform: uppercase;
        color: var(--pc-gold-dark, #9a7c45);
        font-weight: 600;
        margin-bottom: 4px;
      }
      .login-title {
        font-family: var(--font-playfair), serif;
        font-size: 30px;
        font-weight: 900;
        margin: 0 0 28px;
        color: var(--pc-green, #2d3510);
      }
      .field-label {
        display: block;
        font-size: 12px;
        font-weight: 600;
        letter-spacing: 0.02em;
        color: var(--pc-green-mid, #3a4516);
        margin-bottom: 6px;
      }
      .error-text {
        color: #a3402f;
        font-size: 13px;
        margin: 10px 0 0;
      }
      .pc-delete-btn {
        background: #fff5f4;
        color: #a3402f;
        border: 1px solid #f0c9c2;
        border-radius: 8px;
        padding: 9px 16px;
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
      }
      .pc-delete-btn:hover {
        background: #a3402f;
        color: #ffffff;
      }
      .pc-delete-btn:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }

      /* Sidebar — light, Shopify-style: white bg, near-black text, light
         gray active state, not the old dark green panel. */
      .sidebar {
        width: 180px;
        flex-shrink: 0;
        background: #ffffff;
        color: #202223;
        padding: 16px 10px;
        display: flex;
        flex-direction: column;
        gap: 28px;
        position: sticky;
        top: 56px;
        height: calc(100vh - 56px);
        border-right: 1px solid #e3e3e3;
      }
      .sidebar-nav {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .sidebar-link {
        text-align: left;
        background: none;
        border: none;
        color: #202223;
        opacity: 0.85;
        font-family: inherit;
        font-size: 13.5px;
        font-weight: 500;
        padding: 8px 10px;
        border-radius: 8px;
        cursor: pointer;
        transition: background 0.15s ease, opacity 0.15s ease;
      }
      .sidebar-link:hover {
        background: #f1f1f1;
        opacity: 1;
      }
      .sidebar-link:focus-visible {
        outline: 2px solid #008060;
        outline-offset: 2px;
      }
      .sidebar-link-active {
        opacity: 1;
        background: #f1f1f1;
        font-weight: 700;
      }

      /* Main content */
      .main-content {
        flex: 1;
        padding: 36px 44px 60px;
        max-width: 1280px;
        min-width: 0;
        width: 100%;
        box-sizing: border-box;
      }
      .page-header {
        margin-bottom: 22px;
      }
      .page-title {
        font-family: var(--font-playfair), serif;
        font-size: 28px;
        font-weight: 900;
        margin: 0;
        color: var(--pc-green, #2d3510);
      }

      .pc-greeting-block {
        margin-bottom: 28px;
      }
      .pc-greeting-title {
        font-family: var(--font-playfair), serif;
        font-size: 30px;
        font-weight: 900;
        color: #202223;
        margin-bottom: 4px;
      }
      .pc-greeting-sub {
        font-size: 14px;
        color: #6d7175;
        margin-bottom: 20px;
      }
      .pc-ask-box {
        display: flex;
        align-items: center;
        gap: 10px;
        background: #ffffff;
        border: 1px solid #e3e3e3;
        border-radius: 10px;
        padding: 10px 14px;
        max-width: 640px;
        margin-bottom: 16px;
        box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
      }
      .pc-ask-input {
        flex: 1;
        border: none;
        background: none;
        font-size: 14px;
        font-family: inherit;
        outline: none;
        color: #202223;
      }
      .pc-ask-submit {
        background: #202223;
        color: #ffffff;
        border: none;
        border-radius: 8px;
        width: 30px;
        height: 30px;
        cursor: pointer;
        font-size: 14px;
      }
      .pc-quick-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      .pc-quick-action-pill {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        background: #ffffff;
        border: 1px solid #e3e3e3;
        border-radius: 999px;
        padding: 8px 14px;
        font-size: 13px;
        font-weight: 500;
        color: #202223;
        cursor: pointer;
      }
      .pc-quick-action-pill:hover {
        border-color: #b5b5b5;
      }
      .pc-quick-action-count {
        background: #f1f1f1;
        border-radius: 999px;
        padding: 1px 8px;
        font-size: 12px;
        font-weight: 700;
      }

      /* Stat cards */
      .location-summary {
        display: flex;
        flex-wrap: wrap;
        gap: 14px;
        align-items: stretch;
        margin-bottom: 16px;
      }
      .location-toggle {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        align-items: flex-start;
        flex: 1;
        min-width: 220px;
      }
      .dpd-card {
        background: var(--pc-white, #faf8f4);
        border: 1px solid var(--pc-cream-dark, #ede8de);
        border-left: 3px solid var(--pc-green, #2d3510);
        border-radius: 8px;
        padding: 10px 16px;
        min-width: 200px;
      }
      .dpd-label {
        font-size: 11px;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        font-weight: 700;
        color: var(--pc-green-mid, #3a4516);
      }
      .dpd-value {
        font-family: var(--font-playfair), serif;
        font-size: 20px;
        font-weight: 900;
        color: var(--pc-green, #2d3510);
        margin: 2px 0;
      }
      .dpd-meta {
        font-size: 11.5px;
        color: var(--pc-green-mid, #3a4516);
      }
      .area-map {
        background: var(--pc-white, #faf8f4);
        border: 1px solid var(--pc-cream-dark, #ede8de);
        border-radius: 10px;
        padding: 16px 20px;
        margin-bottom: 20px;
      }
      .area-map-toggle {
        display: flex;
        align-items: center;
        justify-content: space-between;
        width: 100%;
        background: none;
        border: none;
        padding: 0;
        cursor: pointer;
        text-align: left;
      }
      .area-map-toggle:has(+ .area-row) {
        margin-bottom: 12px;
      }
      .area-map-title {
        font-family: var(--font-playfair), serif;
        font-weight: 900;
        font-size: 15px;
        color: var(--pc-green, #2d3510);
      }
      .area-map-meta {
        font-size: 12px;
        color: var(--pc-green-mid, #3a4516);
      }
      .area-row {
        display: grid;
        grid-template-columns: 60px 1fr 30px;
        align-items: center;
        gap: 10px;
        margin-bottom: 8px;
        font-size: 13px;
      }
      .area-name {
        font-weight: 700;
        color: var(--pc-green, #2d3510);
      }
      .area-bar-track {
        background: var(--pc-cream, #f5f2ec);
        border-radius: 999px;
        height: 8px;
        overflow: hidden;
      }
      .area-bar-fill {
        background: var(--pc-gold, #c9a84c);
        height: 100%;
        border-radius: 999px;
      }
      .area-count {
        text-align: right;
        color: var(--pc-green-mid, #3a4516);
        font-variant-numeric: tabular-nums;
      }

      .menu-windows-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
        gap: 20px;
        align-items: start;
      }
      .menu-window-card {
        background: var(--pc-white, #faf8f4);
        border: 1px solid var(--pc-cream-dark, #ede8de);
        border-top: 3px solid var(--pc-gold, #c9a84c);
        border-radius: 10px;
        padding: 18px 20px;
        min-width: 0;
      }
      .menu-window-title {
        font-family: var(--font-playfair), serif;
        font-weight: 900;
        font-size: 17px;
        color: var(--pc-green, #2d3510);
        text-transform: capitalize;
      }
      .menu-window-count {
        font-size: 12px;
        color: var(--pc-green-mid, #3a4516);
        margin-bottom: 12px;
      }
      .menu-category-block {
        margin-bottom: 16px;
      }
      .menu-category-title {
        font-size: 11px;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        font-weight: 700;
        color: var(--pc-gold-dark, #9a7c45);
        margin-bottom: 6px;
      }
      .menu-item-row {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 7px 0;
        border-bottom: 1px solid var(--pc-cream-dark, #ede8de);
        cursor: pointer;
      }
      .menu-item-name {
        flex: 1;
        font-size: 13.5px;
        color: var(--pc-green, #2d3510);
      }
      .menu-item-price {
        font-size: 12.5px;
        color: var(--pc-green-mid, #3a4516);
        font-variant-numeric: tabular-nums;
      }
      .menu-toggle {
        position: relative;
        width: 38px;
        height: 22px;
        border-radius: 999px;
        border: none;
        background: var(--pc-cream-dark, #ede8de);
        cursor: pointer;
        flex-shrink: 0;
        transition: background 0.15s ease;
      }
      .menu-toggle:focus-visible {
        outline: 2px solid var(--pc-gold, #c9a84c);
        outline-offset: 2px;
      }
      .menu-toggle-on {
        background: var(--pc-green, #2d3510);
      }
      .menu-toggle-knob {
        position: absolute;
        top: 2px;
        left: 2px;
        width: 18px;
        height: 18px;
        border-radius: 999px;
        background: var(--pc-white, #faf8f4);
        transition: transform 0.15s ease;
      }
      .menu-toggle-on .menu-toggle-knob {
        transform: translateX(16px);
      }

      .map-intro {
        font-size: 13px;
        color: var(--pc-green-mid, #3a4516);
        margin-bottom: 16px;
      }
      .map-panel {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(220px, 320px);
        gap: 20px;
        align-items: start;
      }
      .leaflet-map-container {
        width: 100%;
        height: 480px;
        background: var(--pc-cream, #f5f2ec);
        border: 1px solid var(--pc-cream-dark, #ede8de);
        border-radius: 10px;
        overflow: hidden;
      }
      .map-list {
        background: var(--pc-white, #faf8f4);
        border: 1px solid var(--pc-cream-dark, #ede8de);
        border-radius: 10px;
        padding: 14px 18px;
        max-height: 480px;
        overflow-y: auto;
        min-width: 0;
      }
      .map-list-row {
        display: flex;
        justify-content: space-between;
        padding: 7px 0;
        border-bottom: 1px solid var(--pc-cream-dark, #ede8de);
        font-size: 13.5px;
      }
      .map-list-postcode {
        font-weight: 700;
        color: var(--pc-green, #2d3510);
      }
      .map-list-count {
        color: var(--pc-green-mid, #3a4516);
      }

      .insights-block {
        margin-bottom: 20px;
      }
      .insights-period-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 10px;
        margin-bottom: 20px;
      }
      .alerts-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
        gap: 12px;
      }
      .alert-card {
        background: var(--pc-white, #faf8f4);
        border: 1px solid var(--pc-cream-dark, #ede8de);
        border-top: 3px solid var(--pc-gold, #c9a84c);
        border-radius: 10px;
        padding: 14px 16px;
      }
      .alert-card-muted {
        border-top-color: var(--pc-cream-dark, #ede8de);
        opacity: 0.65;
      }
      .alert-card-value {
        font-family: var(--font-playfair), serif;
        font-size: 20px;
        font-weight: 900;
        color: var(--pc-green, #2d3510);
        line-height: 1.2;
      }
      .alert-card-label {
        font-size: 11.5px;
        color: var(--pc-green-mid, #3a4516);
        margin-top: 4px;
      }
      .ops-subtitle {
        font-family: var(--font-playfair), serif;
        font-size: 15px;
        font-weight: 900;
        color: var(--pc-green, #2d3510);
        margin: 20px 0 10px;
      }
      .progress-rows {
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .progress-row {
        display: grid;
        grid-template-columns: 90px 1fr 40px;
        align-items: center;
        gap: 10px;
      }
      .progress-row-label {
        font-size: 13px;
        font-weight: 600;
        color: var(--pc-green, #2d3510);
      }
      .progress-row-track {
        background: var(--pc-cream, #f5f2ec);
        border-radius: 999px;
        height: 10px;
        overflow: hidden;
      }
      .progress-row-fill {
        background: var(--pc-gold, #c9a84c);
        height: 100%;
        border-radius: 999px;
        transition: width 0.3s ease;
      }
      .progress-row-pct {
        font-size: 12.5px;
        text-align: right;
        color: var(--pc-green-mid, #3a4516);
        font-variant-numeric: tabular-nums;
      }
      .timeline-list {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .timeline-row {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 8px 0;
        border-bottom: 1px solid var(--pc-cream-dark, #ede8de);
      }
      .timeline-done {
        font-weight: 700;
        color: var(--pc-gold-dark, #9a7c45);
        min-width: 52px;
      }
      .timeline-pending {
        color: var(--pc-green-mid, #3a4516);
        opacity: 0.5;
        min-width: 52px;
      }
      .timeline-label {
        flex: 1;
        font-size: 13.5px;
        color: var(--pc-green, #2d3510);
      }
      .insights-block-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        flex-wrap: wrap;
        gap: 12px;
        margin-bottom: 16px;
      }
      .insights-block-title {
        font-family: var(--font-playfair), serif;
        font-size: 19px;
        font-weight: 900;
        color: var(--pc-green, #2d3510);
        margin: 0;
      }
      .hour-chart {
        display: flex;
        align-items: flex-end;
        gap: 4px;
        height: 140px;
        background: var(--pc-white, #faf8f4);
        border: 1px solid var(--pc-cream-dark, #ede8de);
        border-radius: 10px;
        padding: 14px 10px 6px;
      }
      .hour-bar-col {
        flex: 1;
        display: flex;
        flex-direction: column;
        align-items: center;
        height: 100%;
        justify-content: flex-end;
      }
      .hour-bar-track {
        width: 100%;
        height: 100%;
        display: flex;
        align-items: flex-end;
      }
      .hour-bar-fill {
        width: 100%;
        background: var(--pc-gold, #c9a84c);
        border-radius: 2px 2px 0 0;
        min-height: 2px;
      }
      .hour-bar-label {
        font-size: 9px;
        color: var(--pc-green-mid, #3a4516);
        margin-top: 4px;
      }
      .email-lists-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
        gap: 14px;
        margin-top: 14px;
      }
      .email-list-card {
        background: var(--pc-white, #faf8f4);
        border: 1px solid var(--pc-cream-dark, #ede8de);
        border-top: 3px solid var(--pc-gold, #c9a84c);
        border-radius: 10px;
        padding: 14px 16px;
      }
      .email-list-card-featured {
        background: var(--pc-gold-light, #c9f0e2);
        border-color: var(--pc-gold, #008060);
        border-top-width: 3px;
        grid-column: 1 / -1;
      }
      .email-list-header {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        margin-bottom: 10px;
      }
      .email-list-label {
        font-size: 13px;
        font-weight: 600;
        color: var(--pc-green, #2d3510);
      }
      .email-list-count {
        font-family: var(--font-playfair), serif;
        font-size: 20px;
        font-weight: 900;
        color: var(--pc-gold-dark, #9a7c45);
      }
      .email-list-card .btn-primary {
        width: 100%;
        margin-top: 0;
        font-size: 13px;
        padding: 8px 14px;
      }
      .email-list-card .btn-primary:disabled {
        opacity: 0.4;
        cursor: not-allowed;
      }

      @media (max-width: 640px) {
        .map-panel {
          grid-template-columns: 1fr;
        }
        .leaflet-map-container {
          height: 340px;
        }
      }

      .orders-header-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        flex-wrap: wrap;
        gap: 12px;
        margin-bottom: 14px;
      }
      .orders-header-row .btn-primary {
        margin-top: 0;
      }
      .add-order-panel {
        background: var(--pc-white, #faf8f4);
        border: 1px solid var(--pc-cream-dark, #ede8de);
        border-radius: 10px;
        padding: 20px;
        margin-bottom: 20px;
      }
      .add-order-menu-picker {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
        gap: 6px 16px;
        margin-top: 8px;
        margin-bottom: 12px;
        max-height: 320px;
        overflow-y: auto;
        padding: 4px;
        border: 1px solid var(--pc-cream-dark, #ede8de);
        border-radius: 8px;
      }
      .add-order-menu-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 6px 8px;
        border-bottom: 1px solid var(--pc-cream-dark, #ede8de);
      }
      .add-order-menu-name {
        font-size: 13px;
        color: var(--pc-green, #2d3510);
      }
      .add-order-menu-qty {
        width: 60px;
        flex-shrink: 0;
        text-align: center;
      }
      .ao-repeat-section {
        margin-top: 18px;
        padding-top: 16px;
        border-top: 1px solid var(--pc-cream-dark, #ede8de);
      }
      .pc-repeat-checkbox {
        display: flex;
        align-items: flex-start;
        gap: 8px;
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
      }
      .ao-repeat-controls {
        margin-top: 14px;
        display: flex;
        flex-direction: column;
        gap: 12px;
        max-width: 420px;
      }
      .form-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
        gap: 14px;
        margin-bottom: 14px;
      }
      .textarea-input {
        resize: vertical;
        font-family: inherit;
        margin-top: 4px;
        margin-bottom: 14px;
      }

      .status-breakdown {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
        gap: 12px;
        margin-bottom: 20px;
      }
      .status-card {
        text-align: left;
        font-family: inherit;
        cursor: pointer;
        background: var(--pc-white, #faf8f4);
        border: 1px solid var(--pc-cream-dark, #ede8de);
        border-radius: 10px;
        padding: 14px 16px;
        transition: border-color 0.15s ease, box-shadow 0.15s ease;
      }
      .status-card:hover {
        border-color: var(--pc-gold, #c9a84c);
      }
      .status-card:focus-visible {
        outline: 2px solid var(--pc-gold, #c9a84c);
        outline-offset: 2px;
      }
      .status-card-active {
        border-color: var(--pc-green, #2d3510);
        box-shadow: inset 0 0 0 1px var(--pc-green, #2d3510);
      }
      .status-card-label {
        font-size: 11px;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        font-weight: 700;
        color: var(--pc-green-mid, #3a4516);
        margin-bottom: 6px;
      }
      .status-card-value {
        font-family: var(--font-playfair), serif;
        font-size: 24px;
        font-weight: 900;
        color: var(--pc-green, #2d3510);
      }

      .today-snapshot {
        background: var(--pc-green, #2d3510);
        border-radius: 10px;
        padding: 16px 20px;
        margin-bottom: 16px;
      }
      .today-snapshot-title {
        font-size: 11px;
        letter-spacing: 0.1em;
        text-transform: uppercase;
        font-weight: 700;
        color: var(--pc-gold-light, #e8d5b0);
        margin-bottom: 10px;
      }
      .today-snapshot-row {
        display: flex;
        flex-wrap: wrap;
        gap: 28px;
      }
      .today-snapshot-item {
        display: flex;
        flex-direction: column;
      }
      .today-snapshot-value {
        font-family: var(--font-playfair), serif;
        font-size: 26px;
        font-weight: 900;
        color: var(--pc-white, #faf8f4);
        line-height: 1;
      }
      .today-snapshot-label {
        font-size: 11px;
        color: var(--pc-gold-light, #e8d5b0);
        margin-top: 4px;
      }

      .stat-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
        gap: 14px;
        margin-bottom: 32px;
      }
      .stat-card-link {
        display: block;
        width: 100%;
        text-align: left;
        background: none;
        border: none;
        padding: 0;
        margin: 0;
        cursor: pointer;
        font: inherit;
        color: inherit;
      }
      .stat-card-link:hover .stat-card {
        border-color: var(--pc-gold, #c9a84c);
      }
      .stat-card {
        background: var(--pc-white, #faf8f4);
        border: 1px solid var(--pc-cream-dark, #ede8de);
        border-top: 3px solid var(--pc-gold, #c9a84c);
        border-radius: 10px;
        padding: 16px 18px;
      }
      .stat-card-accent {
        border-top-color: var(--pc-green, #2d3510);
        background: var(--pc-green, #2d3510);
        color: var(--pc-white, #faf8f4);
      }
      .stat-card-accent .stat-label {
        color: var(--pc-gold-light, #e8d5b0);
      }
      .stat-label {
        font-size: 11px;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        font-weight: 600;
        color: var(--pc-green-mid, #3a4516);
        margin-bottom: 8px;
      }
      .stat-value {
        font-family: var(--font-playfair), serif;
        font-size: 28px;
        font-weight: 900;
        line-height: 1;
      }

      /* Toolbar / filters */
      .toolbar {
        display: flex;
        gap: 12px;
        flex-wrap: wrap;
        align-items: center;
        margin-bottom: 14px;
      }
      .segment-pills {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        flex: 1;
      }
      .segment-pill {
        font-family: inherit;
        font-size: 12.5px;
        font-weight: 600;
        padding: 7px 13px;
        border-radius: 999px;
        border: 1px solid var(--pc-cream-dark, #ede8de);
        background: var(--pc-white, #faf8f4);
        color: var(--pc-green-mid, #3a4516);
        cursor: pointer;
        transition: all 0.15s ease;
      }
      .segment-pill:hover {
        border-color: var(--pc-gold, #c9a84c);
      }
      .segment-pill:focus-visible {
        outline: 2px solid var(--pc-gold-dark, #9a7c45);
        outline-offset: 2px;
      }
      .segment-pill-active {
        background: var(--pc-green, #2d3510);
        border-color: var(--pc-green, #2d3510);
        color: var(--pc-white, #faf8f4);
      }

      .text-input {
        font-family: inherit;
        font-size: 14px;
        padding: 9px 14px;
        border: 1px solid var(--pc-cream-dark, #ede8de);
        border-radius: 8px;
        background: var(--pc-white, #faf8f4);
        color: var(--pc-green, #2d3510);
        width: 100%;
        box-sizing: border-box;
      }
      .text-input:focus-visible,
      .text-input:focus {
        outline: 2px solid var(--pc-gold, #c9a84c);
        outline-offset: 1px;
        border-color: var(--pc-gold, #c9a84c);
      }
      .search-input {
        max-width: 320px;
      }

      .btn-primary {
        font-family: inherit;
        font-size: 14px;
        font-weight: 700;
        padding: 11px 18px;
        border-radius: 8px;
        border: none;
        background: var(--pc-green, #2d3510);
        color: var(--pc-white, #faf8f4);
        cursor: pointer;
        margin-top: 18px;
      }
      .btn-primary:hover {
        background: var(--pc-green-mid, #3a4516);
      }
      .btn-primary:focus-visible {
        outline: 2px solid var(--pc-gold, #c9a84c);
        outline-offset: 2px;
      }
      .btn-full {
        width: 100%;
      }

      .result-count {
        font-size: 12.5px;
        color: var(--pc-green-mid, #3a4516);
        margin-bottom: 10px;
      }
      .date-filter-toggle-row {
        margin-bottom: 10px;
      }
      .date-filter-toggle {
        font-family: inherit;
        font-size: 12.5px;
        font-weight: 600;
        color: var(--pc-green-mid, #3a4516);
        background: none;
        border: none;
        cursor: pointer;
        padding: 4px 0;
      }
      .date-filter-toggle:hover {
        color: var(--pc-green, #2d3510);
      }
      .date-filter-toggle:focus-visible {
        outline: 2px solid var(--pc-gold, #c9a84c);
        outline-offset: 2px;
      }

      /* Tally chips */
      .tally-row {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
        margin-bottom: 22px;
      }
      .tally-chip {
        text-align: left;
        font-family: inherit;
        cursor: pointer;
        background: var(--pc-white, #faf8f4);
        border: 1px solid var(--pc-cream-dark, #ede8de);
        border-left: 3px solid var(--pc-gold, #c9a84c);
        border-radius: 8px;
        padding: 10px 16px;
        transition: box-shadow 0.15s ease, border-color 0.15s ease;
      }
      .tally-chip:hover {
        border-color: var(--pc-gold-dark, #9a7c45);
      }
      .tally-chip:focus-visible {
        outline: 2px solid var(--pc-gold, #c9a84c);
        outline-offset: 2px;
      }
      .tally-chip-active {
        box-shadow: inset 0 0 0 1px var(--pc-green, #2d3510);
        border-left-color: var(--pc-green, #2d3510);
      }
      .cook-sheet-panel {
        background: var(--pc-white, #faf8f4);
        border: 1px solid var(--pc-cream-dark, #ede8de);
        border-radius: 10px;
        padding: 18px 20px;
        margin-bottom: 22px;
      }
      .box-count-summary {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 16px;
        background: var(--pc-gold-light, #e8d5b0);
        border-radius: 10px;
        padding: 14px 20px;
        margin-bottom: 22px;
        font-size: 14px;
      }
      .box-count-label {
        font-weight: 700;
        color: var(--pc-green, #2d3510);
      }
      .box-count-item {
        color: var(--pc-green-mid, #3a4516);
      }
      .box-count-item strong {
        font-size: 16px;
        color: var(--pc-green, #2d3510);
      }
      .cook-sheet-title {
        font-family: var(--font-playfair), serif;
        font-weight: 900;
        font-size: 17px;
        color: var(--pc-green, #2d3510);
      }
      .cook-sheet-collapse-toggle {
        display: flex;
        align-items: baseline;
        gap: 10px;
        background: none;
        border: none;
        padding: 0;
        cursor: pointer;
        text-align: left;
      }
      .cook-sheet-collapse-meta {
        font-size: 12px;
        color: var(--pc-green-mid, #3a4516);
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
      }
      .stoke-route-map {
        height: 340px;
        border-radius: 12px;
        overflow: hidden;
        border: 1px solid var(--pc-cream-dark, #ede8de);
        margin: 12px 0;
      }
      .stoke-route-pin {
        width: 26px;
        height: 26px;
        border-radius: 50%;
        background: var(--pc-green, #2d3510);
        color: #fff;
        font-size: 12px;
        font-weight: 700;
        display: flex;
        align-items: center;
        justify-content: center;
        border: 2px solid #fff;
        box-shadow: 0 1px 4px rgba(0, 0, 0, 0.35);
      }
      .stoke-route-pin-hq {
        background: var(--pc-gold-dark, #9a7c45);
      }
      .stoke-route-list {
        list-style: none;
        margin: 10px 0 0;
        padding: 0;
      }
      .stoke-route-row {
        display: flex;
        align-items: baseline;
        gap: 8px;
        padding: 6px 4px;
        border-bottom: 1px solid var(--pc-cream-dark, #ede8de);
        font-size: 13.5px;
        color: var(--pc-green, #2d3510);
        cursor: pointer;
      }
      .stoke-route-num {
        font-weight: 700;
        color: var(--pc-gold-dark, #9a7c45);
        min-width: 26px;
      }
      .stoke-route-name {
        font-weight: 600;
      }
      .stoke-route-addr {
        color: var(--pc-green-mid, #3a4516);
        font-size: 12.5px;
      }
      .stoke-route-pin-btns {
        margin-left: auto;
        display: inline-flex;
        gap: 4px;
      }
      .stoke-route-pin-btn {
        font-size: 11px;
        padding: 1px 9px;
        border-radius: 999px;
        border: 1px solid var(--pc-cream-dark, #ede8de);
        background: #fff;
        color: var(--pc-green-mid, #3a4516);
        cursor: pointer;
      }
      .stoke-route-pin-btn-active {
        background: var(--pc-green, #2d3510);
        color: #fff;
        border-color: var(--pc-green, #2d3510);
      }
      .stoke-route-go {
        margin-left: 8px;
        font-size: 11px;
        font-weight: 700;
        padding: 1px 10px;
        border-radius: 999px;
        background: var(--pc-gold-dark, #9a7c45);
        color: #fff;
        text-decoration: none;
        white-space: nowrap;
      }
      .stoke-route-template {
        margin-top: 16px;
      }
      .stoke-route-template-pre {
        white-space: pre-wrap;
        background: var(--pc-cream, #f5f2ec);
        border: 1px solid var(--pc-cream-dark, #ede8de);
        border-radius: 10px;
        padding: 12px 14px;
        font-size: 13px;
        font-family: inherit;
        color: var(--pc-green, #2d3510);
        margin: 8px 0;
      }
      .pc-error-text {
        color: #a33;
        font-size: 13px;
      }
      .pc-bulk-bar {
        position: sticky;
        top: 12px;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        background: #fff;
        border: 1px solid var(--pc-cream-dark, #ede8de);
        border-radius: 14px;
        padding: 10px 14px;
        margin-bottom: 12px;
        box-shadow: 0 6px 24px rgba(45, 53, 16, 0.14);
        z-index: 20;
      }
      .pc-bulk-count {
        font-weight: 700;
        font-size: 13px;
        color: var(--pc-green, #2d3510);
        margin-right: 4px;
      }
      .pc-bulk-msg {
        font-size: 12.5px;
        color: var(--pc-green-mid, #3a4516);
      }
      tr.row-selected td {
        background: var(--pc-cream, #f5f2ec);
      }
      .cook-sheet-header-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        flex-wrap: wrap;
        gap: 10px;
        margin-bottom: 12px;
      }
      .cook-sheet-actions {
        display: flex;
        gap: 8px;
      }
      .cook-sheet-empty {
        font-size: 13.5px;
        color: var(--pc-green-mid, #3a4516);
      }
      .cook-sheet-list {
        list-style: none;
        margin: 0;
        padding: 0;
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
        gap: 0 20px;
        border-top: 1px solid var(--pc-cream-dark, #ede8de);
      }
      .cook-sheet-list li {
        display: flex;
        align-items: baseline;
        font-size: 13.5px;
        color: var(--pc-green, #2d3510);
        padding: 7px 4px;
        border-bottom: 1px solid var(--pc-cream-dark, #ede8de);
      }
      .cook-sheet-row-alt {
        background: rgba(201, 168, 76, 0.05);
      }
      .cook-sheet-name {
        flex: 1;
      }
      .cook-sheet-split {
        display: inline-flex;
        gap: 6px;
        margin-left: 10px;
        font-size: 11px;
        font-weight: 700;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
      }
      .cook-sheet-split-stoke {
        color: var(--pc-green, #2d3510);
        background: var(--pc-cream, #f5f2ec);
        border: 1px solid var(--pc-cream-dark, #ede8de);
        border-radius: 999px;
        padding: 1px 7px;
      }
      .cook-sheet-split-nat {
        color: var(--pc-gold-dark, #9a7c45);
        background: var(--pc-cream, #f5f2ec);
        border: 1px solid var(--pc-cream-dark, #ede8de);
        border-radius: 999px;
        padding: 1px 7px;
      }
      .cook-sheet-total-split {
        font-weight: 400;
        font-size: 12px;
        color: var(--pc-green-mid, #3a4516);
      }
      .cook-sheet-total-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-top: 12px;
        padding-top: 10px;
        border-top: 2px solid var(--pc-green, #2d3510);
        font-family: var(--font-playfair), serif;
        font-weight: 900;
        font-size: 15px;
        color: var(--pc-green, #2d3510);
      }
      .cook-sheet-total-qty {
        color: var(--pc-gold-dark, #9a7c45);
      }
      .cook-sheet-qty {
        font-weight: 700;
        color: var(--pc-gold-dark, #9a7c45);
        margin-right: 8px;
        min-width: 34px;
        display: inline-block;
      }
      .tally-day {
        font-weight: 700;
        font-size: 13.5px;
        text-transform: capitalize;
        color: var(--pc-green, #2d3510);
      }
      .tally-meta {
        font-size: 12.5px;
        color: var(--pc-green-mid, #3a4516);
        margin-top: 2px;
      }

      /* Table */
      .table-wrap {
        overflow-x: auto;
        background: var(--pc-white, #faf8f4);
        border: 1px solid var(--pc-cream-dark, #ede8de);
        border-radius: 10px;
      }
      .data-table {
        width: 100%;
        border-collapse: collapse;
        font-size: 13.5px;
      }
      .data-table th {
        text-align: left;
        padding: 12px 16px;
        background: var(--pc-cream, #f5f2ec);
        color: var(--pc-green-mid, #3a4516);
        font-size: 11px;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        font-weight: 700;
        border-bottom: 1px solid var(--pc-cream-dark, #ede8de);
        white-space: nowrap;
      }
      .data-table td {
        padding: 12px 16px;
        border-bottom: 1px solid var(--pc-cream-dark, #ede8de);
        vertical-align: top;
        color: var(--pc-green, #2d3510);
      }
      .pc-order-list {
        display: flex;
        flex-direction: column;
      }
      .pc-order-list-header {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 8px 16px;
        font-size: 12px;
        color: var(--pc-green-mid, #3a4516);
        border-bottom: 1px solid var(--pc-cream-dark, #ede8de);
      }
      .pc-order-card {
        display: flex;
        flex-direction: column;
        gap: 6px;
        padding: 14px 16px;
        border-bottom: 1px solid var(--pc-cream-dark, #ede8de);
        cursor: pointer;
      }
      .pc-order-card:hover {
        background: var(--pc-cream, #f5f2ec);
      }
      .pc-order-card-selected {
        background: var(--pc-gold-light, #f0e6c8);
      }
      .pc-order-card-top {
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .pc-order-card-name {
        flex: 1;
        font-weight: 700;
        font-size: 15px;
        color: var(--pc-green, #2d3510);
      }
      .pc-order-card-meta {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
        font-size: 13px;
        color: var(--pc-green-mid, #3a4516);
        padding-left: 26px;
      }
      .data-table tbody tr:last-child td {
        border-bottom: none;
      }
      .data-table tbody tr:hover {
        background: var(--pc-cream, #f5f2ec);
      }
      .num {
        font-variant-numeric: tabular-nums;
        font-weight: 600;
      }
      .nowrap {
        white-space: nowrap;
      }
      .capitalize {
        text-transform: capitalize;
      }
      .items-cell {
        max-width: 260px;
        min-width: 200px;
        white-space: normal;
        line-height: 1.4;
      }
      .items-count {
        font-size: 11px;
        color: var(--pc-green-mid, #3a4516);
        opacity: 0.75;
        margin-top: 2px;
      }

      .customer-cell {
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .avatar {
        width: 30px;
        height: 30px;
        border-radius: 999px;
        background: var(--pc-green, #2d3510);
        color: var(--pc-white, #faf8f4);
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 11px;
        font-weight: 700;
        text-transform: uppercase;
        flex-shrink: 0;
      }
      .customer-name {
        font-weight: 600;
        color: var(--pc-green, #2d3510);
      }
      button.customer-name.link-button {
        background: none;
        border: none;
        padding: 0;
        cursor: pointer;
        font-family: inherit;
        font-size: inherit;
        display: block;
      }
      button.customer-name.link-button:hover {
        text-decoration: underline;
      }
      .customer-email {
        font-size: 12px;
        color: var(--pc-green-mid, #3a4516);
        opacity: 0.85;
      }

      /* Status pills */
      .pill {
        display: inline-block;
        font-size: 11.5px;
        font-weight: 700;
        padding: 3px 10px;
        border-radius: 999px;
        white-space: nowrap;
      }
      .pill-active {
        background: #e3ead0;
        color: #3a4d1e;
      }
      .pill-muted {
        background: var(--pc-cream-dark, #ede8de);
        color: var(--pc-green-mid, #3a4516);
      }
      .pill-warn {
        background: var(--pc-gold-light, #e8d5b0);
        color: var(--pc-gold-dark, #9a7c45);
      }
      .pill-danger {
        background: #f5d5d0;
        color: #9a2e1e;
      }

      .empty-panel {
        background: var(--pc-white, #faf8f4);
        border: 1px dashed var(--pc-cream-dark, #ede8de);
        border-radius: 10px;
        padding: 28px;
        color: var(--pc-green-mid, #3a4516);
        font-size: 14px;
      }

      @media (max-width: 720px) {
        .pc-topbar-search { display: none; }
        .pc-topbar-store-pill { display: none; }
        .pc-topbar-hamburger { display: inline-flex; }
        .pc-admin-shell {
          flex-direction: column;
        }
        .sidebar {
          position: fixed;
          top: 56px;
          left: 0;
          height: calc(100vh - 56px);
          width: 260px;
          flex-direction: column;
          transform: translateX(-100%);
          transition: transform 0.25s ease;
          z-index: 1500;
          box-shadow: 4px 0 24px rgba(0, 0, 0, 0.15);
        }
        .sidebar-mobile-open {
          transform: translateX(0);
        }
        .sidebar-nav {
          flex-direction: column;
        }
        .pc-sidebar-backdrop {
          position: fixed;
          inset: 56px 0 0 0;
          background: rgba(0, 0, 0, 0.4);
          z-index: 1400;
        }
        .main-content {
          padding: 24px 18px 40px;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        * {
          transition: none !important;
        }
      }
    `}</style>
  )
}
