// The Twual Pro upgrade offer, in two shapes: an inline panel (the last onboarding step) and a popup
// sheet (daily limit reached, or scrolling past a shared opportunity). Card details are never
// collected here: "Go Pro" opens Paystack's or Flutterwave's secure checkout page.
import { useEffect, useRef, useState } from 'react'
import { twualApi } from './lib/api'
import { STATEMENT_NOTE } from './lib/billingBrand'
import { findPrice, PricingControls, resolveChoice, usePlans, usePricingChoice, PRO_CODE } from './landing/PricingPlans'
import './styles/upgrade.css'

export type UpgradeReason = 'welcome' | 'limit' | 'shared'

const BENEFITS = [
  ['Unlimited opportunities', 'Open every match on your Line, every day. Free shows 5 a day.'],
  ['First to know', 'Alerts the moment a new opportunity matches your profile.'],
  ['Never miss a deadline', 'Tracker reminders for every application you are working on.'],
  ['Save and track without limits', 'Lock, move and share as many opportunities as you want.'],
] as const

const COPY: Record<UpgradeReason, { kicker: string; title: [string, string]; lead: string }> = {
  welcome: { kicker: '05 · YOUR PLAN', title: ['Your Line is ready.', 'See all of it with Pro.'], lead: 'Start free with 5 opportunities a day, or go Pro and open every match from day one. Cancel any time.' },
  limit: { kicker: 'TODAY’S 5 FREE PICKS ARE USED', title: ['You are on a roll.', 'Keep going with Pro.'], lead: 'Free opens 5 opportunities a day. Pro opens every one, every day. Or wait: 5 more unlock free at midnight, Lagos time.' },
  shared: { kicker: 'THERE IS MORE ON TWUAL', title: ['Liked this one?', 'Your Line has more.'], lead: 'Twual matches you with verified scholarships, jobs, fellowships and grants from around the world. Join free for 5 a day, or go Pro for all of them.' },
}

/** Africa/Lagos calendar day, the same day the free quota uses. */
export const lagosDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(new Date())

// ---- open the sheet from anywhere in the Runner app ----
const EVENT = 'twual:upgrade'
export function openUpgrade(reason: UpgradeReason = 'limit') { window.dispatchEvent(new CustomEvent<UpgradeReason>(EVENT, { detail: reason })) }
/** Mounted once in the Runner app; shows the sheet whenever openUpgrade() is called. */
export function UpgradeHost() {
  const [reason, setReason] = useState<UpgradeReason | null>(null)
  useEffect(() => { const open = (event: Event) => setReason((event as CustomEvent<UpgradeReason>).detail || 'limit'); window.addEventListener(EVENT, open); return () => window.removeEventListener(EVENT, open) }, [])
  return reason ? <UpgradeSheet reason={reason} signedIn onClose={() => setReason(null)} /> : null
}

function Tick() { return <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="8" fill="currentColor" opacity=".14" /><path d="M4.6 8.3l2.2 2.2 4.6-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg> }

/** Benefits, the Monthly/Yearly (and NGN/USD) choice, and the action buttons. */
export function UpgradePanel({ reason, signedIn, onSkip, next = '/app', titleId = 'upgrade-title' }: { reason: UpgradeReason; signedIn: boolean; onSkip: () => void; next?: string; titleId?: string }) {
  const plans = usePlans(); const [wanted] = usePricingChoice()
  const choice = resolveChoice(plans, wanted); const price = findPrice(plans, choice.interval, choice.currency)
  const features = plans.find(plan => plan.code === PRO_CODE)
  const [busy, setBusy] = useState(false); const [error, setError] = useState('')
  const copy = COPY[reason]
  const goPro = async () => {
    setBusy(true); setError('')
    try { const checkout = await twualApi.startBillingCheckout('', { plan: 'twual_pro', interval: choice.interval, currency: choice.currency }); window.location.assign(checkout.authorization_url) } catch (reason) { setError(reason instanceof Error && reason.message ? reason.message : 'Could not open checkout. Please try again.'); setBusy(false) }
  }
  const signup = (target: string) => `/app?mode=signup&next=${encodeURIComponent(target)}`
  return <div className="upgrade-panel">
    <p className="kicker">{copy.kicker}</p>
    <h2 id={titleId}>{copy.title[0]}<br /><em>{copy.title[1]}</em></h2>
    <p className="upgrade-lead">{copy.lead}</p>
    <ul className="upgrade-benefits">{BENEFITS.map(([title, body]) => <li key={title}><Tick /><span><strong>{title}</strong><small>{body}</small></span></li>)}</ul>
    {features && <PricingControls plans={plans} idPrefix={`upgrade-${reason}`} />}
    <p className="upgrade-price" aria-live="polite">{price ? <><strong>{price.display_amount}</strong><span>/{price.interval === 'year' ? 'year' : 'month'}</span>{price.interval === 'year' && <small>{price.monthly_equivalent_display} a month, billed yearly{price.savings_percent ? ` · save ${price.savings_percent}%` : ''}</small>}</> : <strong>Twual Pro</strong>}</p>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="upgrade-actions">
      {signedIn ? <button type="button" className="button button-accent" onClick={() => void goPro()} disabled={busy}>{busy ? 'Opening secure checkout…' : 'Add card and go Pro ↗'}</button> : <a className="button button-accent" href={signup('/app/billing')}>Go Pro ↗</a>}
      {signedIn ? <button type="button" className="button button-outline" onClick={onSkip} disabled={busy}>{reason === 'welcome' ? 'Start free · 5 a day' : 'Maybe later'}</button> : <a className="button button-dark" href={signup(next)}>Join free · 5 a day</a>}
    </div>
    <p className="upgrade-fine">{signedIn ? <>You add your card on the secure Paystack or Flutterwave page. Twual never sees your card number. {STATEMENT_NOTE} Cancel any time; Pro stays on until the period you paid for ends.</> : <>Already have an account? <a href={`/app?mode=signin&next=${encodeURIComponent(next)}`}>Sign in</a>. No listing on Twual will ever ask you to pay to apply.</>}</p>
  </div>
}

/** The offer as a popup: a bottom sheet on phones, a centred card on larger screens. */
export function UpgradeSheet({ reason, signedIn, onClose, next }: { reason: UpgradeReason; signedIn: boolean; onClose: () => void; next?: string }) {
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    panel.current?.querySelector<HTMLElement>('.upgrade-actions .button')?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
      if (event.key !== 'Tab' || !panel.current) return
      const items = [...panel.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled])')]
      const first = items[0], last = items[items.length - 1]
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() } else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
    }
    document.addEventListener('keydown', onKey); document.body.classList.add('modal-open')
    return () => { document.removeEventListener('keydown', onKey); document.body.classList.remove('modal-open'); previous?.focus?.() }
  }, [])
  return <div className="upgrade-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}>
    <div className="upgrade-sheet" role="dialog" aria-modal="true" aria-labelledby="upgrade-sheet-title" ref={panel}>
      <span className="upgrade-grip" aria-hidden="true" />
      <button type="button" className="upgrade-close" onClick={onClose} aria-label="Close">×</button>
      <UpgradePanel reason={reason} signedIn={signedIn} onSkip={onClose} next={next} titleId="upgrade-sheet-title" />
    </div>
  </div>
}
