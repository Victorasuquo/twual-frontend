// Shared plan cards for /pricing, the landing pricing section and /app/billing.
// Prices come from GET /billing/plans, with a bundled fallback that matches the API's catalogue.
import { useEffect, useState, useSyncExternalStore } from 'react'
import type { BillingCurrency, BillingInterval, BillingPlan, BillingPrice } from '../lib/api'
import { twualApi } from '../lib/api'
import { SIGNUP_URL } from './SiteNav'
import '../styles/pricing.css'
import { STATEMENT_NOTE } from '../lib/billingBrand'

export const PRO_CODE = 'twual_pro'
export const PRO_AI_CODE = 'twual_pro_ai'
export type PricingChoice = { interval: BillingInterval; currency: BillingCurrency }

const FREE_FEATURES = ['5 opportunities a day, across every category', 'Scholarships and funded study included', 'Your personal Line, ranked for you', 'Locks, your Locker and your Trail', 'Reels from verified organisations']

function price(interval: BillingInterval, currency: BillingCurrency, amount: number, monthly: number, available = true): BillingPrice {
  const months = interval === 'year' ? 12 : 1, equivalent = Math.round(amount / months)
  return { interval, currency, amount_minor: amount, display_amount: formatMinor(amount, currency), monthly_equivalent_minor: equivalent, monthly_equivalent_display: formatMinor(equivalent, currency), savings_percent: interval === 'year' ? Math.round((1 - amount / (monthly * 12)) * 100) : 0, available }
}

/** Mirrors the backend catalogue: ₦999/month, ₦11,389/year, $0.99/month, $11.29/year (yearly = 12 months less 5%). */
export const FALLBACK_PLANS: BillingPlan[] = [
  { code: 'twual_free', display_name: 'Twual Free', price_minor: 0, currency: 'NGN', interval: 'monthly', features: FREE_FEATURES, active: true, available: true, prices: [] },
  { code: PRO_CODE, display_name: 'Twual Pro', price_minor: 99900, currency: 'NGN', interval: 'monthly', features: ['Unlimited opportunities every day', 'Early alerts on new matches', 'Application tracking reminders', 'Priority support'], active: true, available: true, paystack_configured: true, prices: [price('month', 'NGN', 99900, 99900), price('year', 'NGN', 1138900, 99900), price('month', 'USD', 99, 99), price('year', 'USD', 1129, 99)] },
  { code: PRO_AI_CODE, display_name: 'Twual Pro AI', price_minor: 500, currency: 'USD', interval: 'monthly', features: ['Everything in Twual Pro', 'AI CV review, tailored to each opportunity', 'AI-drafted application essays and cover letters', 'AI eligibility check before you apply', 'Interview prep with AI'], active: false, available: false, coming_soon: true, prices: [price('month', 'USD', 500, 500, false)] },
]

export function formatMinor(amount: number, currency: string, whole = false) {
  const major = amount / 100, symbol = currency === 'USD' ? '$' : currency === 'NGN' ? '₦' : `${currency} `
  const digits = whole || (currency === 'NGN' && amount % 100 === 0) || (currency === 'USD' && amount % 100 === 0) ? 0 : 2
  return `${symbol}${(whole ? Math.round(major) : major).toLocaleString('en-NG', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`
}

// ---- plans: fetched once per page load, shared by every PricingPlans on the page ----
let plansRequest: Promise<BillingPlan[]> | null = null
function loadPlans() {
  plansRequest ??= twualApi.getBillingPlans().then(plans => plans.some(plan => plan.code === PRO_CODE && plan.prices?.length) ? plans : FALLBACK_PLANS).catch(() => { plansRequest = null; return FALLBACK_PLANS })
  return plansRequest
}
export function usePlans() {
  const [plans, setPlans] = useState<BillingPlan[]>(FALLBACK_PLANS)
  useEffect(() => { let live = true; void loadPlans().then(next => { if (live) setPlans(next) }); return () => { live = false } }, [])
  return plans
}

// ---- the Monthly/Yearly and NGN/USD choice, persisted in localStorage and shared live ----
const CHOICE_KEY = 'twual.pricing.choice'
const listeners = new Set<() => void>()
function readChoice(): PricingChoice {
  try { const raw = JSON.parse(window.localStorage.getItem(CHOICE_KEY) || '{}'); return { interval: raw.interval === 'year' ? 'year' : 'month', currency: raw.currency === 'USD' ? 'USD' : 'NGN' } } catch { return { interval: 'month', currency: 'NGN' } }
}
let choice: PricingChoice = typeof window === 'undefined' ? { interval: 'month', currency: 'NGN' } : readChoice()
function setChoice(patch: Partial<PricingChoice>) {
  choice = { ...choice, ...patch }
  try { window.localStorage.setItem(CHOICE_KEY, JSON.stringify(choice)) } catch { /* private mode: keep it in memory */ }
  listeners.forEach(listener => listener())
}
function subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener) } }
export function usePricingChoice(): [PricingChoice, (patch: Partial<PricingChoice>) => void] {
  return [useSyncExternalStore(subscribe, () => choice, () => choice), setChoice]
}

export function proPrices(plans: BillingPlan[]) { return plans.find(plan => plan.code === PRO_CODE)?.prices || [] }
export function findPrice(plans: BillingPlan[], interval: BillingInterval, currency: BillingCurrency) { return proPrices(plans).find(row => row.interval === interval && row.currency === currency) }
/** The price to show. Every catalogued price can be viewed; whether it can be bought (`available`) is checked only at checkout. */
export function resolveChoice(plans: BillingPlan[], wanted: PricingChoice): PricingChoice & { usdAvailable: boolean; yearAvailable: boolean } {
  const prices = proPrices(plans)
  const usdAvailable = prices.some(row => row.currency === 'USD')
  const currency: BillingCurrency = wanted.currency === 'USD' && !usdAvailable ? 'NGN' : wanted.currency
  const yearAvailable = prices.some(row => row.currency === currency && row.interval === 'year')
  return { currency, interval: wanted.interval === 'year' && !yearAvailable ? 'month' : wanted.interval, usdAvailable, yearAvailable }
}
export function priceLabel(row: BillingPrice | undefined) { return row ? `${row.display_amount}/${row.interval === 'year' ? 'year' : 'month'}` : '' }

function Check() { return <svg className="pp-tick" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M2.5 7.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg> }

function Segmented<T extends string>({ name, legend, value, options, onChange }: { name: string; legend: string; value: T; options: { value: T; label: string; pill?: string; disabled?: boolean }[]; onChange: (value: T) => void }) {
  const active = Math.max(0, options.findIndex(option => option.value === value))
  return <fieldset className="pp-toggle" data-active={active}><legend className="pp-sr">{legend}</legend><span className="pp-thumb" aria-hidden="true" />{options.map(option => <label key={option.value} className={`${option.value === value ? 'is-on' : ''}${option.disabled ? ' is-disabled' : ''}`}><input type="radio" name={name} value={option.value} checked={option.value === value} disabled={option.disabled} onChange={() => onChange(option.value)} /><span>{option.label}{option.pill && <em className="pp-pill">{option.pill}</em>}</span></label>)}</fieldset>
}

export function PricingControls({ plans, idPrefix = 'pp' }: { plans: BillingPlan[]; idPrefix?: string }) {
  const [wanted, update] = usePricingChoice()
  const { interval, currency, usdAvailable, yearAvailable } = resolveChoice(plans, wanted)
  const savings = Math.max(0, ...proPrices(plans).filter(row => row.interval === 'year').map(row => row.savings_percent))
  return <div className="pp-controls">
    <Segmented name={`${idPrefix}-interval`} legend="Billing period" value={interval} onChange={next => update({ interval: next })} options={[{ value: 'month', label: 'Monthly' }, { value: 'year', label: 'Yearly', pill: savings ? `Save ${savings}%` : undefined, disabled: !yearAvailable }]} />
    {usdAvailable && <Segmented name={`${idPrefix}-currency`} legend="Currency" value={currency} onChange={next => update({ currency: next })} options={[{ value: 'NGN', label: '₦ NGN' }, { value: 'USD', label: '$ USD' }]} />}
  </div>
}

type Variant = 'page' | 'landing' | 'app'

export function PricingPlans({ variant = 'page', isPro = false, busy = false, onChoosePro, idPrefix }: { variant?: Variant; isPro?: boolean; busy?: boolean; onChoosePro?: (choice: PricingChoice) => void; idPrefix?: string }) {
  const plans = usePlans()
  const [wanted] = usePricingChoice()
  const { interval, currency } = resolveChoice(plans, wanted)
  const pro = plans.find(plan => plan.code === PRO_CODE) || FALLBACK_PLANS[1]
  const ai = plans.find(plan => plan.code === PRO_AI_CODE) || FALLBACK_PLANS[2]
  const current = findPrice(plans, interval, currency)
  const monthly = findPrice(plans, 'month', currency)
  const yearly = interval === 'year' && current && monthly ? current : undefined
  const saved = yearly && monthly ? monthly.amount_minor * 12 - yearly.amount_minor : 0
  const aiUsd = ai.prices?.find(row => row.currency === 'USD') || FALLBACK_PLANS[2].prices![0]
  const unit = interval === 'year' ? '/year' : '/month'
  const proFeatures = pro.features.includes('Everything in Free') ? pro.features : [...pro.features, 'Everything in Free']
  const key = `${interval}-${currency}`
  const app = variant === 'app'
  const proCta = app
    ? (isPro ? null : pro.paystack_configured === false ? <p className="pp-note">Payments are not available yet. Please check back soon.</p> : current?.available === false ? <p className="pp-note">This price is not available yet. Try monthly or naira.</p> : <button className="button button-accent" onClick={() => onChoosePro?.({ interval, currency })} disabled={busy}>{busy ? 'Opening checkout…' : `Go Pro · ${priceLabel(current)} ↗`}</button>)
    : <a className="button button-accent" href="/app/billing">Go Pro ↗</a>
  return <div className={`pp pp-${variant}`}>
    <PricingControls plans={plans} idPrefix={idPrefix || `pp-${variant}`} />
    <div className="pp-grid">
      <article className={`pp-card${app && !isPro ? ' is-current' : ''}`}>
        {app && !isPro && <span className="pp-tag">YOUR PLAN</span>}
        <header><p className="pp-name">TWUAL FREE</p><p className="pp-price"><strong key={key} className="pp-amount">{currency === 'USD' ? '$0' : '₦0'}</strong><span>forever</span></p><p className="pp-sub">Everything you need to find your next move.</p></header>
        <ul>{FREE_FEATURES.map(item => <li key={item}><Check />{item}</li>)}</ul>
        {!app && <a className="button button-outline" href={SIGNUP_URL}>Get started free ↗</a>}
      </article>
      <article className={`pp-card pp-featured${app && isPro ? ' is-current' : ''}`}>
        {app && isPro ? <span className="pp-tag">YOUR PLAN</span> : <span className="pp-tag pp-tag-light">MOST POPULAR</span>}
        <header><p className="pp-name">{pro.display_name.toUpperCase()}</p><p className="pp-price" aria-live="polite"><strong key={key} className="pp-amount">{current?.display_amount || formatMinor(pro.price_minor, 'NGN')}</strong><span>{unit}</span></p>
          <p className="pp-sub" key={`sub-${key}`}>{yearly ? <>≈ {formatMinor(yearly.monthly_equivalent_minor, currency, currency === 'NGN')} a month, billed yearly. <b>You save {formatMinor(saved, currency)}.</b></> : 'Billed monthly. Cancel any time.'}</p></header>
        <ul>{proFeatures.map(item => <li key={item}><Check />{item}</li>)}</ul>
        {proCta}
      </article>
      <article className="pp-card pp-soon" aria-label={`${ai.display_name}, coming soon`}>
        <span className="pp-tag pp-tag-soon">COMING SOON</span>
        <header><p className="pp-name">{ai.display_name.toUpperCase()}</p><p className="pp-price"><strong className="pp-amount">{formatMinor(aiUsd.amount_minor, 'USD')}</strong><span>/month</span></p><p className="pp-sub">{currency === 'NGN' ? `${formatMinor(aiUsd.amount_minor, 'USD')}/month · naira pricing at launch.` : 'AI that helps you apply, not just find.'}</p></header>
        <ul>{ai.features.map(item => <li key={item}><Check />{item}</li>)}</ul>
        <button className="button button-outline" disabled aria-disabled="true">Coming soon</button>
      </article>
    </div>
    <p className="pp-foot">{currency === 'USD' ? 'Charged in US dollars' : 'Charged in naira'} by Paystack or Flutterwave{interval === 'year' ? ', once a year' : ', once a month'}. {STATEMENT_NOTE} Pro stays on until the period you paid for ends. No listing on Twual will ever ask you for money.</p>
  </div>
}
