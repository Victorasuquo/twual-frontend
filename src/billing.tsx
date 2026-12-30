import { useEffect, useMemo, useState } from 'react'
import { BillingCheckoutStatus, BillingPayment, BillingSummary, twualApi } from './lib/api'
import { billingApi, PRO_PLAN_CODE, Quota } from './lib/api/billing'
import { FALLBACK_PLANS, findPrice, formatMinor, PricingChoice, PricingPlans, priceLabel, resolveChoice, usePlans, usePricingChoice } from './landing/PricingPlans'
import './styles/billing.css'
import { STATEMENT_NOTE } from './lib/billingBrand'

const FREE_DAILY_LIMIT = 5

function money(amount: number, currency = 'NGN') { return formatMinor(amount, currency || 'NGN') }
function periodWord(interval?: string | null) { return interval === 'year' ? 'yearly' : 'monthly' }
function dateLabel(value?: string | null) { return value ? new Date(value).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Not available yet' }
function resetLabel(value: string) { const at = new Date(value); return Number.isNaN(at.getTime()) ? 'at midnight, Lagos time' : `at ${at.toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' })}${at.toDateString() === new Date().toDateString() ? ' today' : ' tomorrow'} (midnight in Lagos)` }
function statusCopy(summary: BillingSummary) {
  if (!summary.entitlement_active) return { label: 'Twual Free', tone: 'neutral', detail: `You can open ${FREE_DAILY_LIMIT} opportunities a day, across every category. Go Pro for unlimited access.` }
  if (summary.subscription?.cancel_at_period_end) return { label: 'Twual Pro · ending', tone: 'warning', detail: `Renewal is off. Pro stays active until ${dateLabel(summary.next_billing_date)}, then you return to ${FREE_DAILY_LIMIT} a day.` }
  return { label: 'Twual Pro · active', tone: 'good', detail: `Unlimited opportunities every day. Next billing date: ${dateLabel(summary.next_billing_date)}.` }
}

function QuotaMeter({ quota, failed }: { quota: Quota | null; failed: boolean }) {
  if (!quota) return <section className="billing-quota" aria-live="polite"><p className="kicker">TODAY’S OPPORTUNITIES</p><p className="billing-quota-unavailable">{failed ? 'We could not load today’s count. It will show here once you are back online.' : 'Checking today’s count…'}</p></section>
  if (quota.plan === 'pro' || quota.limit === null) return <section className="billing-quota" aria-labelledby="quota-title"><div className="billing-quota-head"><p className="kicker" id="quota-title">TODAY’S OPPORTUNITIES</p><span className="kicker">UNLIMITED</span></div><p className="billing-quota-count">{quota.used}<small>opened today</small></p><p className="billing-quota-note">Twual Pro has no daily cap. Open as many opportunities as you need.</p></section>
  const limit = quota.limit, used = Math.min(quota.used, limit), remaining = quota.remaining ?? Math.max(0, limit - used), full = remaining === 0
  return <section className="billing-quota" aria-labelledby="quota-title">
    <div className="billing-quota-head"><p className="kicker" id="quota-title">TODAY’S OPPORTUNITIES</p><span className="kicker">FREE · {limit} A DAY</span></div>
    <p className="billing-quota-count">{used} of {limit}<small>opened today</small></p>
    <div className={`billing-quota-bar${full ? ' is-full' : ''}`} role="progressbar" aria-label="Opportunities opened today" aria-valuemin={0} aria-valuemax={limit} aria-valuenow={used} aria-valuetext={`${used} of ${limit} opened, ${remaining} left`}><span style={{ width: `${limit ? (used / limit) * 100 : 100}%` }} /></div>
    <p className="billing-quota-note">{full ? `You have used today’s ${limit}. New picks unlock ${resetLabel(quota.resets_at)}. Opportunities you already opened today stay open.` : `${remaining} left today. Your count resets ${resetLabel(quota.resets_at)}. Re-opening one you have seen today is free.`}</p>
  </section>
}

export function BillingPanel({ token, onBack }: { token: string; onBack: () => void }) {
  const [summary, setSummary] = useState<BillingSummary | null>(null)
  const [payments, setPayments] = useState<BillingPayment[]>([])
  const plans = usePlans()
  const [wanted] = usePricingChoice()
  const pro = plans.find(plan => plan.code === PRO_PLAN_CODE) || FALLBACK_PLANS[1]
  const [quota, setQuota] = useState<Quota | null>(null)
  const [quotaFailed, setQuotaFailed] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const load = async () => {
    setLoading(true); setError('')
    billingApi.getQuota(token).then(next => { setQuota(next); setQuotaFailed(false) }).catch(() => setQuotaFailed(true))
    try { const [nextSummary, nextPayments] = await Promise.all([twualApi.getBillingSummary(token), twualApi.getBillingPayments(token)]); setSummary(nextSummary); setPayments(nextPayments) } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not load billing') } finally { setLoading(false) }
  }
  useEffect(() => { void load() }, [])
  const state = useMemo(() => summary ? statusCopy(summary) : null, [summary])
  const upgrade = async (choice: PricingChoice = resolveChoice(plans, wanted)) => { setBusy(true); setError(''); try { const checkout = await twualApi.startBillingCheckout(token, { plan: 'twual_pro', interval: choice.interval, currency: choice.currency }); window.location.assign(checkout.authorization_url) } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not start checkout'); setBusy(false) } }
  const cancel = async () => { if (!window.confirm(`Turn off renewal for Twual Pro? Pro stays active until the end of the period you have paid for, then you go back to ${FREE_DAILY_LIMIT} opportunities a day.`)) return; setBusy(true); setError(''); try { await twualApi.cancelBillingSubscription(token); await load() } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not cancel subscription') } finally { setBusy(false) } }
  const resume = async () => { setBusy(true); setError(''); try { await twualApi.resumeBillingSubscription(token); await load() } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not resume subscription') } finally { setBusy(false) } }
  if (loading && !summary) return <div className="billing-panel" aria-busy="true"><span className="billing-sr-only">Loading your plan…</span><div className="billing-skeleton" /><div className="billing-skeleton billing-skeleton-short" /></div>
  if (error && !summary) return <div className="workspace-panel billing-panel"><p className="kicker">BILLING</p><h2>We could not open<br /><em>your plan details.</em></h2><p className="form-error" role="alert">{error}</p><button className="button button-dark" onClick={() => void load()}>Try again ↗</button></div>
  if (!summary || !state) return null
  const isPro = summary.entitlement_active
  const chosen = resolveChoice(plans, wanted)
  const chosenPrice = findPrice(plans, chosen.interval, chosen.currency)
  const subInterval = summary.subscription?.billing_interval || 'month', subCurrency = summary.subscription?.currency || 'NGN'
  const paidPrice = findPrice(plans, subInterval, subCurrency)
  return <div className="billing-panel">
    <div className="billing-topline"><button className="text-link" onClick={onBack}>← Back to The Line</button><span>SECURE PAYMENTS BY PAYSTACK</span></div>
    {error && <p className="form-error billing-error" role="alert">{error}</p>}
    <section className={`billing-status-card tone-${state.tone}`}>
      <div><p className="kicker">CURRENT PLAN</p><h2>{state.label}</h2><p>{state.detail}</p></div>
      <div className="billing-status-mark" aria-hidden="true">{isPro ? '∞' : FREE_DAILY_LIMIT}</div>
      {!isPro && pro.paystack_configured !== false && <button className="button button-accent" onClick={() => void upgrade()} disabled={busy}>{busy ? 'Opening checkout…' : `Go Pro · ${priceLabel(chosenPrice)} ↗`}</button>}
      {isPro && summary.subscription?.cancel_at_period_end && <button className="button button-dark" onClick={() => void resume()} disabled={busy}>{busy ? 'Resuming…' : 'Turn renewal back on'}</button>}
      {isPro && !summary.subscription?.cancel_at_period_end && summary.subscription?.provider_subscription_ref && <button className="button button-outline" onClick={() => void cancel()} disabled={busy}>{busy ? 'Updating…' : 'Cancel renewal'}</button>}
    </section>
    <QuotaMeter quota={quota} failed={quotaFailed} />
    <PricingPlans variant="app" isPro={isPro} busy={busy} onChoosePro={choice => void upgrade(choice)} />
    <section className="billing-overview-grid">
      <article><span>YOUR PRICE</span><strong>{isPro ? (paidPrice?.display_amount || money(summary.current_plan.price_minor, summary.current_plan.currency)) : money(0, chosen.currency)}</strong><small>{isPro ? `Twual Pro · ${periodWord(subInterval)} · ${subCurrency}` : `Free · ${FREE_DAILY_LIMIT} a day`}</small></article>
      <article><span>PAYMENT STATUS</span><strong>{summary.latest_payment_status ? summary.latest_payment_status.replaceAll('_', ' ') : 'No payments yet'}</strong><small>{summary.pending_checkout ? 'Checkout waiting for payment confirmation' : 'Only confirmed payments count'}</small></article>
      <article><span>NEXT BILLING DATE</span><strong>{isPro ? dateLabel(summary.next_billing_date) : '—'}</strong><small>{summary.subscription?.cancel_at_period_end ? 'Renewal is off' : isPro ? (subInterval === 'year' ? 'Renews yearly' : 'Renews monthly') : 'No subscription'}</small></article>
    </section>
    <section className="billing-features"><div><p className="kicker">HOW PRO WORKS</p><h2>Pro removes the cap,<br /><em>not your chances.</em></h2><p>Free and Pro see the same opportunities in every category, including scholarships. Pro removes the daily limit and adds alerts and reminders. It never changes your eligibility, Fit Score or ranking.</p></div><ul>{pro.features.map(feature => <li key={feature}><span>✓</span>{feature}</li>)}</ul></section>
    <section className="billing-history"><div className="dashboard-section-head"><div><p className="kicker">PAYMENT HISTORY</p><h2>Your receipts<br /><em>in one place.</em></h2></div></div>{payments.length ? <div className="billing-payment-list">{payments.map(payment => <article key={payment.id}><div><strong>{payment.reference}</strong><small>{dateLabel(payment.paid_at)}{payment.channel ? ` · ${payment.channel}` : ''}</small></div><div><strong>{money(payment.amount, payment.currency || 'NGN')}</strong><span className={`billing-payment-status status-${payment.status}`}>{payment.status}</span></div>{payment.receipt_url ? <a href={payment.receipt_url} target="_blank" rel="noreferrer">Receipt ↗</a> : <span className="muted">Receipt record</span>}</article>)}</div> : <div className="billing-empty"><span>01</span><div><h3>No payments yet.</h3><p>Your confirmed payments will show here after you go Pro.</p></div></div>}</section>
    <p className="billing-footnote">Twual does not store card details. Paystack or Flutterwave processes payment, and Twual keeps only the references needed to show your plan and receipts. {STATEMENT_NOTE}</p>
  </div>
}

export function BillingResult({ token, onBack }: { token: string; onBack: () => void }) {
  const params = new URLSearchParams(window.location.search)
  // Paystack returns ?reference=&trxref=; Flutterwave returns ?status=&tx_ref=&transaction_id=.
  const reference = params.get('reference') || params.get('trxref') || params.get('tx_ref') || ''
  const closedAtProvider = params.get('status') === 'cancelled'
  const [result, setResult] = useState<BillingCheckoutStatus | null>(null)
  const [error, setError] = useState('')
  const [checking, setChecking] = useState(true)
  const check = async (verify = false) => { if (!reference) { setChecking(false); setError('No checkout reference was found.'); return } try { const next = verify ? await twualApi.verifyBillingCheckout(token, reference) : await twualApi.getBillingCheckout(token, reference); setResult(next); if (next.status === 'pending' && !verify) setTimeout(() => void check(true), 1800) } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not confirm payment') } finally { setChecking(false) } }
  useEffect(() => { void check() }, [])
  const provider = result?.provider === 'flutterwave' ? 'Flutterwave' : result?.provider === 'paystack' ? 'Paystack' : 'the payment provider'
  const cancelled = closedAtProvider && !checking && result?.status === 'pending'
  const status = cancelled ? 'cancelled' : result?.status || (checking ? 'pending' : 'failed')
  const heading = status === 'success' ? 'Twual Pro is ready.' : status === 'cancelled' ? 'Payment was cancelled.' : status === 'pending' ? 'Payment is being confirmed.' : status === 'expired' ? 'This checkout expired.' : 'Payment needs another try.'
  return <main className="billing-result"><a className="wordmark" href="/"> <span className="mark">t</span> twual</a><section className={`billing-result-card result-${status}`} aria-live="polite"><span className="billing-result-icon" aria-hidden="true">{status === 'success' ? '✓' : status === 'pending' ? '…' : '!'}</span><p className="kicker">{result?.provider ? `${provider.toUpperCase()} CHECKOUT` : 'SECURE CHECKOUT'}</p><h1>{heading}</h1><p>{error || (status === 'cancelled' ? 'Nothing was charged. You can start again from billing whenever you are ready.' : result?.message) || (status === 'success' ? `You now have unlimited opportunities every day${result?.amount && result.currency ? `, billed ${periodWord(result.billing_interval)} at ${money(result.amount, result.currency)}` : ''}.` : status === 'pending' ? `Keep this page open for a moment. Pro only switches on after ${provider} confirms your payment.` : `Nothing is charged as active until ${provider} confirms the payment.`)}</p>{status === 'success' ? <button className="button button-accent" onClick={onBack}>Open my plan ↗</button> : <div className="billing-result-actions"><button className="button button-dark" onClick={() => { setChecking(true); void check(true) }} disabled={checking}>{checking ? 'Checking…' : 'Check again'}</button><button className="button button-outline" onClick={onBack}>Back to billing</button></div>}</section><p className="billing-footnote">{STATEMENT_NOTE} Reference: {reference || 'not supplied'}{result?.amount && result.currency ? ` · Twual Pro ${periodWord(result.billing_interval)} · ${money(result.amount, result.currency)}` : ''}</p></main>
}
