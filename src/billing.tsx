import { useEffect, useMemo, useState } from 'react'
import { BillingCheckoutStatus, BillingPayment, BillingSummary, twualApi } from './lib/api'

function naira(amount: number, currency = 'NGN') { return new Intl.NumberFormat('en-NG', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount / 100) }
function dateLabel(value?: string | null) { return value ? new Date(value).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Not available yet' }
function statusCopy(summary: BillingSummary) {
  if (!summary.entitlement_active) return { label: 'Free plan', tone: 'neutral', detail: 'Your Line stays free. Upgrade when you want more planning tools.' }
  if (summary.subscription?.cancel_at_period_end) return { label: 'Plus · ending at period end', tone: 'warning', detail: `Your access remains active until ${dateLabel(summary.next_billing_date)}.` }
  return { label: 'Plus · active', tone: 'good', detail: `Next billing date: ${dateLabel(summary.next_billing_date)}.` }
}

export function BillingPanel({ token, onBack }: { token: string; onBack: () => void }) {
  const [summary, setSummary] = useState<BillingSummary | null>(null)
  const [payments, setPayments] = useState<BillingPayment[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const load = async () => { setLoading(true); setError(''); try { const [nextSummary, nextPayments] = await Promise.all([twualApi.getBillingSummary(token), twualApi.getBillingPayments(token)]); setSummary(nextSummary); setPayments(nextPayments) } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not load billing') } finally { setLoading(false) } }
  useEffect(() => { void load() }, [])
  const state = useMemo(() => summary ? statusCopy(summary) : null, [summary])
  const upgrade = async () => { setBusy(true); setError(''); try { const checkout = await twualApi.startBillingCheckout(token); window.location.assign(checkout.authorization_url) } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not start Paystack checkout'); setBusy(false) } }
  const cancel = async () => { if (!window.confirm('Cancel renewal for Twual Plus? Your access will stay active until the current paid period ends.')) return; setBusy(true); try { await twualApi.cancelBillingSubscription(token); await load() } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not cancel subscription') } finally { setBusy(false) } }
  const resume = async () => { setBusy(true); try { await twualApi.resumeBillingSubscription(token); await load() } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not resume subscription') } finally { setBusy(false) } }
  if (loading) return <div className="billing-panel"><div className="billing-skeleton" /><div className="billing-skeleton billing-skeleton-short" /></div>
  if (error && !summary) return <div className="workspace-panel billing-panel"><p className="kicker">BILLING</p><h2>We could not open<br /><em>your plan details.</em></h2><p className="form-error">{error}</p><button className="button button-dark" onClick={() => void load()}>Try again ↗</button></div>
  if (!summary || !state) return null
  return <div className="billing-panel">
    <div className="billing-topline"><button className="text-link" onClick={onBack}>← Back to The Line</button><span>SECURE PAYMENTS BY PAYSTACK</span></div>
    {error && <p className="form-error billing-error">{error}</p>}
    <section className={`billing-status-card tone-${state.tone}`}>
      <div><p className="kicker">CURRENT PLAN</p><h2>{state.label}</h2><p>{state.detail}</p></div>
      <div className="billing-status-mark" aria-hidden="true">{summary.entitlement_active ? '＋' : '○'}</div>
      {!summary.entitlement_active && <button className="button button-accent" onClick={() => void upgrade()} disabled={busy}>{busy ? 'Opening checkout…' : 'Upgrade to Plus ↗'}</button>}
      {summary.entitlement_active && summary.subscription?.cancel_at_period_end && <button className="button button-dark" onClick={() => void resume()} disabled={busy}>{busy ? 'Resuming…' : 'Resume renewal'}</button>}
      {summary.entitlement_active && !summary.subscription?.cancel_at_period_end && <button className="button button-outline" onClick={() => void cancel()} disabled={busy}>{busy ? 'Updating…' : 'Cancel renewal'}</button>}
    </section>
    <section className="billing-overview-grid">
      <article><span>MONTHLY PRICE</span><strong>{naira(summary.entitlement_active ? summary.current_plan.price_minor : 0)}</strong><small>{summary.entitlement_active ? 'Twual Plus · monthly' : 'Discovery remains free'}</small></article>
      <article><span>PAYMENT STATUS</span><strong>{summary.latest_payment_status ? summary.latest_payment_status.replaceAll('_', ' ') : 'No payments yet'}</strong><small>{summary.pending_checkout ? 'Checkout pending confirmation' : 'Webhook-confirmed records only'}</small></article>
      <article><span>NEXT BILLING DATE</span><strong>{summary.entitlement_active ? dateLabel(summary.next_billing_date) : '—'}</strong><small>{summary.subscription?.cancel_at_period_end ? 'Renewal is off' : 'Your plan timing'}</small></article>
    </section>
    <section className="billing-features"><div><p className="kicker">TWUAL PLUS</p><h2>Pay for momentum,<br /><em>never access to hope.</em></h2><p>Plus adds planning and reminder tools. It never changes your eligibility, Fit Score, ranking or access to free opportunities.</p></div><ul>{summary.current_plan.features.map(feature => <li key={feature}><span>✓</span>{feature}</li>)}</ul></section>
    <section className="billing-history"><div className="dashboard-section-head"><div><p className="kicker">PAYMENT HISTORY</p><h2>Your receipts<br /><em>in one place.</em></h2></div></div>{payments.length ? <div className="billing-payment-list">{payments.map(payment => <article key={payment.id}><div><strong>{payment.reference}</strong><small>{dateLabel(payment.paid_at)}{payment.channel ? ` · ${payment.channel}` : ''}</small></div><div><strong>{naira(payment.amount, payment.currency)}</strong><span className={`billing-payment-status status-${payment.status}`}>{payment.status}</span></div>{payment.receipt_url ? <a href={payment.receipt_url} target="_blank" rel="noreferrer">Receipt ↗</a> : <span className="muted">Receipt record</span>}</article>)}</div> : <div className="billing-empty"><span>01</span><div><h3>No payments yet.</h3><p>Your Paystack-confirmed payment records will appear here after your first successful upgrade.</p></div></div>}</section>
    <p className="billing-footnote">Twual does not store card details. Paystack processes payment, while Twual keeps only the references needed to show your plan and receipts.</p>
  </div>
}

export function BillingResult({ token, onBack }: { token: string; onBack: () => void }) {
  const reference = new URLSearchParams(window.location.search).get('reference') || new URLSearchParams(window.location.search).get('trxref') || ''
  const [result, setResult] = useState<BillingCheckoutStatus | null>(null)
  const [error, setError] = useState('')
  const [checking, setChecking] = useState(true)
  const check = async (verify = false) => { if (!reference) { setChecking(false); setError('No Paystack checkout reference was found.'); return } try { const next = verify ? await twualApi.verifyBillingCheckout(token, reference) : await twualApi.getBillingCheckout(token, reference); setResult(next); if (next.status === 'pending' && !verify) setTimeout(() => void check(true), 1800) } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not confirm payment') } finally { setChecking(false) } }
  useEffect(() => { void check() }, [])
  const status = result?.status || (checking ? 'pending' : 'failed')
  const heading = status === 'success' ? 'Plus is ready.' : status === 'pending' ? 'Payment is being confirmed.' : status === 'expired' ? 'This checkout expired.' : 'Payment needs another try.'
  return <main className="billing-result"><a className="wordmark" href="/"> <span className="mark">t</span> twual</a><section className={`billing-result-card result-${status}`}><span className="billing-result-icon">{status === 'success' ? '✓' : status === 'pending' ? '…' : '!'}</span><p className="kicker">PAYSTACK CHECKOUT</p><h1>{heading}</h1><p>{error || result?.message || (status === 'success' ? 'Your Twual Plus tools are now available.' : status === 'pending' ? 'Keep this page open for a moment. We only activate access after Paystack confirms the payment.' : 'No charge will be treated as active until Paystack confirms it.')}</p>{status === 'success' ? <button className="button button-accent" onClick={onBack}>Open my dashboard ↗</button> : <div className="billing-result-actions"><button className="button button-dark" onClick={() => { setChecking(true); void check(true) }} disabled={checking}>{checking ? 'Checking…' : 'Check again'}</button><button className="button button-outline" onClick={onBack}>Back to billing</button></div>}</section><p className="billing-footnote">Reference: {reference || 'not supplied'}</p></main>
}
