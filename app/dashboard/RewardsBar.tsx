'use client'

import { DELIVERY_BOX, DESSERT_BOX, rewardProgress, type RewardCredit } from '@/lib/milestone-rewards'

// Loyalty progress: one bar with a marker at box 4 (free dessert) and box 8
// (free delivery). Progress comes straight from orders_completed.
export default function RewardsBar({ ordersCompleted, credit = null }: { ordersCompleted: number; credit?: RewardCredit | null }) {
  const { boxes, target, next, boxesToNext } = rewardProgress(ordersCompleted)
  const shown = Math.min(boxes, target)
  const pct = (shown / target) * 100
  const markerPct = (DESSERT_BOX / target) * 100

  let message = 'You have reached every reward. Thank you for staying with us.'
  if (next === 'dessert') {
    message =
      boxesToNext === 1
        ? 'Your next box comes with a free dessert. Tick the box at checkout to add it.'
        : `${boxesToNext} more boxes until your free dessert.`
  } else if (next === 'free_delivery') {
    message =
      boxesToNext === 1
        ? 'Your next box comes with free delivery.'
        : `${boxesToNext} more boxes until free delivery.`
  }

  const creditTitle =
    credit?.delivery && credit.dessert
      ? 'Free dessert and free delivery on your next box'
      : credit?.delivery
        ? 'Free delivery on your next box'
        : credit?.dessert
          ? 'You have a free dessert waiting'
          : null
  const creditText = [
    credit?.delivery ? 'Free delivery is automatically added to your order.' : '',
    credit?.dessert ? 'Tick the box at checkout to add your dessert.' : '',
  ]
    .filter(Boolean)
    .join(' ')

  const marker = (left: string, reached: boolean): React.CSSProperties => ({
    position: 'absolute',
    left,
    top: 5,
    width: 16,
    height: 16,
    marginLeft: -11,
    borderRadius: '50%',
    background: reached ? '#b8932f' : '#ffffff',
    border: '3px solid #b8932f',
  })

  return (
    <div
      style={{
        background: '#fff',
        borderRadius: 14,
        padding: 20,
        margin: '0 0 20px',
        display: 'flex',
        flexDirection: 'column',
        gap: 14,
        color: '#2d3510',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
        <h2 style={{ margin: 0, fontSize: 22, lineHeight: 1.1 }} className="pc-mp-title">
          Your rewards
        </h2>
        <div style={{ fontSize: 15, fontWeight: 700 }}>
          {shown} of {target} boxes
        </div>
      </div>
      {creditTitle ? (
        <div style={{ background: '#2d3510', color: '#fff', borderRadius: 12, padding: '14px 16px' }}>
          <div style={{ fontSize: 18, fontWeight: 700, lineHeight: 1.3 }}>
            {creditTitle}
          </div>
          <div style={{ fontSize: 15, lineHeight: 1.45, marginTop: 4 }}>
            {creditText}
          </div>
        </div>
      ) : (
        <div style={{ fontSize: 15, lineHeight: 1.45, color: '#4a5340' }}>{message}</div>
      )}
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={target}
        aria-valuenow={shown}
        aria-label={`${shown} of ${target} boxes`}
        style={{ position: 'relative', height: 84, margin: '4px 11px 0 11px' }}
      >
        <div style={{ position: 'absolute', left: -11, right: -11, top: 11, height: 10, borderRadius: 100, background: '#e8e0d0' }} />
        <div
          style={{
            position: 'absolute',
            left: -11,
            width: `calc(${pct}% + ${pct > 0 ? 11 : 0}px)`,
            top: 11,
            height: 10,
            borderRadius: 100,
            background: '#2d3510',
            transition: 'width 0.6s ease',
          }}
        />
        <div style={marker(`${markerPct}%`, boxes >= DESSERT_BOX)} />
        <div style={marker('100%', boxes >= DELIVERY_BOX)} />
        <div style={{ position: 'absolute', left: `${markerPct}%`, top: 38, width: 130, marginLeft: -65, textAlign: 'center', fontSize: 14, lineHeight: 1.35 }}>
          <strong>Box {DESSERT_BOX}</strong>
          <br />
          Free dessert
        </div>
        <div style={{ position: 'absolute', right: -11, top: 38, width: 130, textAlign: 'right', fontSize: 14, lineHeight: 1.35 }}>
          <strong>Box {DELIVERY_BOX}</strong>
          <br />
          Free delivery
        </div>
      </div>
    </div>
  )
}
