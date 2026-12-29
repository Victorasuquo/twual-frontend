// Admin → Customers: Runner metrics, a searchable paginated list, and one customer's activity with
// account actions. Backend: app/routers/customers.py.
import { FormEvent, useEffect, useState } from 'react'
import { customersApi, type CustomerDetail, type CustomerQuery, type CustomerRow, type CustomerStatus, type Ranked } from './lib/api/customers'
import { ConfirmDialog, Dialog, Drawer, EmptyState, ErrorState, Loading, errorText, fmtDate, fmtNumber, useLoad } from './source'
import './styles/customers.css'

type Notify = (message: string, tone?: 'good' | 'bad') => void

const pctChange = (now: number, before: number) => before ? Math.round((now - before) * 100 / before) : now ? 100 : 0
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]?.toUpperCase()).join('') || '·'
const STATUS_TEXT: Record<CustomerStatus, string> = { active: 'Active', suspended: 'Suspended', deleted: 'Deleted' }

function Avatar({ name, url, size = 36 }: { name: string; url: string | null; size?: number }) {
  return url ? <img className="cu-avatar" src={url} alt="" width={size} height={size} style={{ width: size, height: size }} /> : <span className="cu-avatar cu-avatar-empty" style={{ width: size, height: size, fontSize: size * .38 }} aria-hidden="true">{initials(name)}</span>
}
function StatusPill({ status }: { status: CustomerStatus }) { return <span className={`cu-status cu-status-${status}`}><span aria-hidden="true">{status === 'active' ? '●' : status === 'suspended' ? '⏸' : '✕'}</span>{STATUS_TEXT[status]}</span> }
function PlanPill({ plan }: { plan: 'pro' | 'free' }) { return <span className={`cu-plan cu-plan-${plan}`}>{plan === 'pro' ? 'Pro' : 'Free'}</span> }

// ---- metrics --------------------------------------------------------------------------------------
function SignupBars({ days }: { days: { date: string; count: number }[] }) {
  const [hover, setHover] = useState<number | null>(null)
  const [table, setTable] = useState(false)
  const max = Math.max(1, ...days.map(day => day.count))
  const label = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
  return <section className="pt-card cu-chart">
    <header className="cu-chart-head"><div><h2>Sign-ups, last 14 days</h2><p className="pt-muted">New customer accounts per day (Lagos time)</p></div><button className="pt-link" onClick={() => setTable(value => !value)} aria-pressed={table}>{table ? 'Show chart' : 'Show table'}</button></header>
    {table ? <table className="pt-table cu-mini-table"><thead><tr><th scope="col">Day</th><th scope="col">Sign-ups</th></tr></thead><tbody>{days.map(day => <tr key={day.date}><td>{label(day.date)}</td><td>{fmtNumber(day.count)}</td></tr>)}</tbody></table>
      : <div className="cu-bars" role="img" aria-label={`Sign-ups per day: ${days.map(day => `${label(day.date)} ${day.count}`).join(', ')}`} onMouseLeave={() => setHover(null)}>
        <div className="cu-bars-grid" aria-hidden="true"><span>{fmtNumber(max)}</span><span>0</span></div>
        {days.map((day, index) => <button key={day.date} type="button" className={`cu-bar${hover === index ? ' is-hover' : ''}`} onMouseEnter={() => setHover(index)} onFocus={() => setHover(index)} onBlur={() => setHover(null)} aria-label={`${label(day.date)}: ${day.count} sign-ups`}>
          <i style={{ height: `${Math.max(day.count ? 4 : 0, day.count * 100 / max)}%` }} />
          {hover === index && <span className="cu-tip" role="tooltip"><strong>{fmtNumber(day.count)}</strong> {day.count === 1 ? 'sign-up' : 'sign-ups'}<small>{label(day.date)}</small></span>}
          {(index === 0 || index === days.length - 1 || index === 7) && <em aria-hidden="true">{index === days.length - 1 ? 'Today' : label(day.date)}</em>}
        </button>)}
      </div>}
  </section>
}

function RankedBars({ title, note, rows, empty, onPick }: { title: string; note: string; rows: Ranked[]; empty: string; onPick?: (label: string) => void }) {
  const max = Math.max(1, ...rows.map(row => row.count))
  return <section className="pt-card cu-ranked"><h2>{title}</h2><p className="pt-muted">{note}</p>
    {rows.length ? <ol>{rows.map(row => <li key={row.label}>
      {onPick ? <button type="button" className="cu-ranked-label" onClick={() => onPick(row.label)} title={`Show customers in ${row.label}`}>{row.label}</button> : <span className="cu-ranked-label">{row.label}</span>}
      <span className="cu-ranked-track" aria-hidden="true"><i style={{ width: `${row.count * 100 / max}%` }} /></span>
      <strong>{fmtNumber(row.count)}</strong>
    </li>)}</ol> : <p className="pt-muted cu-empty-line">{empty}</p>}
  </section>
}

// ---- section --------------------------------------------------------------------------------------
export function CustomersSection({ notify }: { notify: Notify }) {
  const metrics = useLoad(() => customersApi.metrics(), [])
  const [query, setQuery] = useState<CustomerQuery>({ status: 'active', plan: 'all', joined: 'all', sort: 'newest', page: 1, page_size: 20 })
  const [search, setSearch] = useState('')
  const list = useLoad(() => customersApi.list(query), [JSON.stringify(query)])
  const [openId, setOpenId] = useState<string | null>(() => new URLSearchParams(window.location.search).get('customer'))
  const set = (patch: CustomerQuery) => setQuery(current => ({ ...current, page: 1, ...patch }))
  useEffect(() => { const timer = window.setTimeout(() => { if ((query.q || '') !== search.trim()) set({ q: search.trim() || undefined }) }, 300); return () => window.clearTimeout(timer) }, [search]) // eslint-disable-line react-hooks/exhaustive-deps
  const open = (id: string | null) => { setOpenId(id); const url = new URL(window.location.href); if (id) url.searchParams.set('customer', id); else url.searchParams.delete('customer'); window.history.replaceState(null, '', url) }
  const changed = () => { metrics.reload(); list.reload() }
  const pickCountry = (label: string) => { setSearch(''); set({ country: label.includes(',') ? label.split(',').pop()!.trim() : label, q: undefined }); document.getElementById('cu-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }

  const m = metrics.data
  const week = m ? pctChange(m.new_7d, m.new_prev_7d) : 0
  const kpis: Array<[string, string, string, (() => void)?]> = m ? [
    ['Total customers', fmtNumber(m.total), 'Runner accounts, excluding deleted'],
    ['New today', fmtNumber(m.new_today), `${fmtNumber(m.new_yesterday)} yesterday`, () => set({ joined: 'today', status: 'all' })],
    ['Active today', fmtNumber(m.active_today), 'Opened at least one opportunity'],
    ['New this week', fmtNumber(m.new_7d), `${week >= 0 ? '▲' : '▼'} ${Math.abs(week)}% vs the week before`, () => set({ joined: '7d', status: 'all' })],
    ['Twual Pro', fmtNumber(m.pro), `${m.pro_percent}% of customers`, () => set({ plan: 'pro' })],
    ['Finished onboarding', `${m.onboarded_percent}%`, 'Picked at least one interest'],
    ['Email verified', `${m.verified_percent}%`, 'Confirmed their email address'],
    ['Suspended', fmtNumber(m.suspended), 'Cannot sign in', () => set({ status: 'suspended' })],
  ] : []

  return <div className="cu">
    {metrics.loading ? <Loading label="Loading customer metrics" /> : metrics.error ? <ErrorState message={metrics.error} onRetry={metrics.reload} /> : m && <>
      <div className="pt-kpis cu-kpis">{kpis.map(([label, value, note, onClick]) => onClick
        ? <button key={label} type="button" onClick={onClick} title="Filter the list"><span>{label}</span><strong>{value}</strong><small>{note}</small></button>
        : <div key={label}><span>{label}</span><strong>{value}</strong><small>{note}</small></div>)}</div>
      <SignupBars days={m.signups_14d} />
      <div className="cu-ranked-grid">
        <RankedBars title="Top regions" note="Where customers say they are based" rows={m.top_regions} empty="No locations yet." onPick={pickCountry} />
        <RankedBars title="Top countries" note="Country of residence" rows={m.top_countries} empty="No locations yet." onPick={pickCountry} />
        <RankedBars title="Interests by category" note="Customers interested in each category" rows={m.top_categories} empty="No interests picked yet." />
        <RankedBars title="Locked, by category" note="Saved opportunities by category" rows={m.locked_categories} empty="Nothing locked yet." />
      </div>
    </>}

    <section className="pt-section" id="cu-list"><h2>Customers</h2>
      <div className="pt-toolbar cu-toolbar">
        <label className="cu-search"><span className="pt-visually-hidden">Search customers</span><input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search name, email or location" /></label>
        <label><span className="pt-visually-hidden">Status</span><select value={query.status} onChange={event => set({ status: event.target.value as CustomerQuery['status'] })}><option value="active">Active</option><option value="suspended">Suspended</option><option value="deleted">Deleted</option><option value="all">All statuses</option></select></label>
        <label><span className="pt-visually-hidden">Plan</span><select value={query.plan} onChange={event => set({ plan: event.target.value as CustomerQuery['plan'] })}><option value="all">All plans</option><option value="pro">Twual Pro</option><option value="free">Free</option></select></label>
        <label><span className="pt-visually-hidden">Joined</span><select value={query.joined} onChange={event => set({ joined: event.target.value as CustomerQuery['joined'] })}><option value="all">Joined any time</option><option value="today">Joined today</option><option value="7d">Last 7 days</option><option value="30d">Last 30 days</option></select></label>
        <label><span className="pt-visually-hidden">Sort</span><select value={query.sort} onChange={event => set({ sort: event.target.value as CustomerQuery['sort'] })}><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="active">Recently active</option><option value="name">Name A–Z</option></select></label>
        {query.country && <button type="button" className="cu-filter-chip" onClick={() => set({ country: undefined })}>{query.country} <span aria-hidden="true">×</span><span className="pt-visually-hidden">Clear country filter</span></button>}
      </div>
      {list.loading && !list.data ? <Loading label="Loading customers" /> : list.error ? <ErrorState message={list.error} onRetry={list.reload} /> : list.data && (list.data.items.length ? <>
        <table className={`pt-table cu-table${list.loading ? ' is-busy' : ''}`}><thead><tr><th scope="col">Customer</th><th scope="col">Plan</th><th scope="col">Location</th><th scope="col">Joined</th><th scope="col">Last active</th><th scope="col">Locks</th><th scope="col">Status</th></tr></thead>
          <tbody>{list.data.items.map((row: CustomerRow) => <tr key={row.id}>
            <td data-label="Customer"><button className="cu-person" onClick={() => open(row.id)}><Avatar name={row.full_name} url={row.avatar_url} /><span><strong>{row.full_name}</strong><small>{row.email}{!row.email_verified && ' · unverified'}</small></span></button></td>
            <td data-label="Plan"><PlanPill plan={row.plan} /></td>
            <td data-label="Location">{row.location || <span className="pt-muted">—</span>}</td>
            <td data-label="Joined">{fmtDate(row.joined_at)}</td>
            <td data-label="Last active">{row.last_active_at ? fmtDate(row.last_active_at, true) : <span className="pt-muted">Never</span>}</td>
            <td data-label="Locks">{fmtNumber(row.locks)}</td>
            <td data-label="Status"><StatusPill status={row.status} /></td>
          </tr>)}</tbody></table>
        <nav className="cu-pager" aria-label="Customer pages">
          <span className="pt-muted">{fmtNumber((list.data.page - 1) * list.data.page_size + 1)}–{fmtNumber(Math.min(list.data.total, list.data.page * list.data.page_size))} of {fmtNumber(list.data.total)}</span>
          <div>
            <button className="button button-outline button-small" disabled={list.data.page <= 1} onClick={() => setQuery(current => ({ ...current, page: (current.page || 1) - 1 }))}>← Previous</button>
            <span>Page {list.data.page} of {list.data.pages}</span>
            <button className="button button-outline button-small" disabled={list.data.page >= list.data.pages} onClick={() => setQuery(current => ({ ...current, page: (current.page || 1) + 1 }))}>Next →</button>
          </div>
          <label><span className="pt-muted">Per page</span><select value={query.page_size} onChange={event => set({ page_size: Number(event.target.value) })}>{[10, 20, 50, 100].map(size => <option key={size} value={size}>{size}</option>)}</select></label>
        </nav>
      </> : <EmptyState title="No customers match" body="Try a different search or filter." />)}
    </section>
    {openId && <CustomerDrawer id={openId} onClose={() => open(null)} onChanged={changed} notify={notify} />}
  </div>
}

// ---- one customer ---------------------------------------------------------------------------------
type Action = 'suspend' | 'reactivate' | 'signout' | 'delete'

function CustomerDrawer({ id, onClose, onChanged, notify }: { id: string; onClose: () => void; onChanged: () => void; notify: Notify }) {
  const { data: c, error, loading, reload } = useLoad(() => customersApi.detail(id), [id])
  const [action, setAction] = useState<Action | null>(null)
  const [tab, setTab] = useState<'locks' | 'moves' | 'views' | 'history'>('locks')
  const done = (message: string) => { notify(message); reload(); onChanged() }
  return <Drawer title={c?.full_name || 'Customer'} subtitle="Customer" onClose={onClose}>
    {loading && !c ? <Loading label="Loading customer" /> : error ? <ErrorState message={error} onRetry={reload} /> : c && <div className="cu-detail">
      <div className="cu-detail-head"><Avatar name={c.full_name} url={c.avatar_url} size={64} /><div><p><strong>{c.email}</strong></p><p className="cu-pills"><StatusPill status={c.status} /><PlanPill plan={c.plan.name} />{c.email_verified ? <span className="cu-tag">Email verified</span> : <span className="cu-tag cu-tag-warn">Email not verified</span>}</p>{c.bio && <p className="cu-bio">{c.bio}</p>}</div></div>
      {c.status === 'suspended' && <p className="cu-notice" role="note"><strong>Suspended {fmtDate(c.suspended_at, true)}.</strong> {c.suspended_reason}</p>}

      <dl className="cu-stats">{([['Locked', c.stats.locked], ['Applications', c.stats.moves], ['Opportunities seen', c.stats.opportunities_seen], ['Seen today', c.stats.seen_today], ['Reels watched', c.stats.reels_watched], ['Watch minutes', c.stats.watch_minutes]] as Array<[string, number]>).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{fmtNumber(value)}</dd></div>)}</dl>

      <dl className="pt-dl">
        <div><dt>Joined</dt><dd>{fmtDate(c.joined_at, true)}</dd></div>
        <div><dt>Signs in with</dt><dd>{c.sign_in.length ? c.sign_in.map(method => method === 'google' ? 'Google' : 'Password').join(' and ') : '—'}</dd></div>
        <div><dt>Based in</dt><dd>{c.profile.location || '—'}</dd></div>
        <div><dt>Nationality</dt><dd>{c.profile.nationality || '—'}</dd></div>
        <div><dt>Stage</dt><dd>{c.profile.career_stage || '—'}{c.profile.education_level ? ` · ${c.profile.education_level}` : ''}</dd></div>
        <div><dt>Plan</dt><dd>{c.plan.name === 'pro' ? `Twual Pro${c.plan.pro_until ? ` until ${fmtDate(c.plan.pro_until)}` : ''}` : 'Free'}{c.plan.subscription && ` · ${c.plan.subscription.status}, ${c.plan.subscription.interval === 'year' ? 'yearly' : 'monthly'} in ${c.plan.subscription.currency}${c.plan.subscription.cancel_at_period_end ? ', cancels at period end' : ''}`}</dd></div>
        <div><dt>Profile</dt><dd>{c.profile.completion_percent}% complete</dd></div>
      </dl>
      {(c.profile.interests.length > 0 || c.profile.skills.length > 0) && <div className="cu-chips">{c.profile.interests.map(item => <span key={`i-${item}`} className="cu-chip">{item}</span>)}{c.profile.skills.map(item => <span key={`s-${item}`} className="cu-chip cu-chip-skill">{item}</span>)}</div>}

      <div className="cu-tabs" role="tablist" aria-label="Customer activity">{([['locks', `Locked (${c.locks.length})`], ['moves', `Applications (${c.moves.length})`], ['views', 'Recently viewed'], ['history', 'Admin history']] as Array<[typeof tab, string]>).map(([key, label]) => <button key={key} role="tab" aria-selected={tab === key} className={tab === key ? 'selected' : ''} onClick={() => setTab(key)}>{label}</button>)}</div>
      <div role="tabpanel" className="cu-panel">
        {tab === 'locks' && (c.locks.length ? <ul className="cu-list">{c.locks.map(item => <li key={item.id}><div><strong>{item.title}</strong><small>{item.category}{item.organisation ? ` · ${item.organisation}` : ''}</small></div><span><small>Locked {fmtDate(item.locked_at)}</small><small>{item.deadline ? `Closes ${fmtDate(item.deadline)}` : 'No deadline'}</small></span></li>)}</ul> : <p className="pt-muted">No locked opportunities.</p>)}
        {tab === 'moves' && (c.moves.length ? <ul className="cu-list">{c.moves.map(item => <li key={item.id}><div><strong>{item.title}</strong><small>{item.category}{item.organisation ? ` · ${item.organisation}` : ''}</small></div><span><span className="cu-tag">{item.move_status}</span><small>Updated {fmtDate(item.updated_at)}</small></span></li>)}</ul> : <p className="pt-muted">No applications tracked.</p>)}
        {tab === 'views' && (c.recent_views.length ? <ul className="cu-list">{c.recent_views.map((item, index) => <li key={`${item.id}-${index}`}><div><strong>{item.title}</strong><small>From {item.source}</small></div><span><small>{fmtDate(item.viewed_at, true)}</small></span></li>)}</ul> : <p className="pt-muted">No opportunities opened yet.</p>)}
        {tab === 'history' && (c.history.length ? <ul className="cu-list">{c.history.map((item, index) => <li key={index}><div><strong>{item.action.replace('user.', '').replace('_', ' ')}</strong>{typeof item.details.reason === 'string' && <small>{item.details.reason}</small>}</div><span><small>{fmtDate(item.at, true)}</small></span></li>)}</ul> : <p className="pt-muted">No admin actions on this account.</p>)}
      </div>

      {c.status !== 'deleted' && <div className="cu-actions">
        {c.status === 'active' ? <button className="button button-outline" onClick={() => setAction('suspend')}>Suspend account</button> : <button className="button button-dark" onClick={() => setAction('reactivate')}>Reactivate account</button>}
        <button className="button button-outline" onClick={() => setAction('signout')}>Sign out everywhere</button>
        <button className="button cu-danger" onClick={() => setAction('delete')}>Delete account</button>
      </div>}
    </div>}

    {c && action === 'suspend' && <ConfirmDialog title={`Suspend ${c.full_name}?`} danger confirmLabel="Suspend" reason={{ label: 'Reason (kept in the admin history)', placeholder: 'e.g. Posting spam links in applications' }} body={<p>They are signed out on every device and cannot sign in until you reactivate the account. Their data is kept.</p>} onConfirm={async reason => { await customersApi.suspend(c.id, reason); done(`${c.full_name} is suspended.`) }} onClose={() => setAction(null)} />}
    {c && action === 'reactivate' && <ConfirmDialog title={`Reactivate ${c.full_name}?`} confirmLabel="Reactivate" body={<p>They can sign in again straight away.</p>} onConfirm={async () => { await customersApi.reactivate(c.id); done(`${c.full_name} can sign in again.`) }} onClose={() => setAction(null)} />}
    {c && action === 'signout' && <ConfirmDialog title={`Sign ${c.full_name} out everywhere?`} confirmLabel="Sign out" body={<p>Every session on every device ends. They can sign in again normally.</p>} onConfirm={async () => { await customersApi.signOut(c.id); done(`${c.full_name} was signed out everywhere.`) }} onClose={() => setAction(null)} />}
    {c && action === 'delete' && <DeleteDialog customer={c} onClose={() => setAction(null)} onDone={() => { setAction(null); done(`${c.full_name}'s account was deleted.`) }} />}
  </Drawer>
}

function DeleteDialog({ customer, onClose, onDone }: { customer: CustomerDetail; onClose: () => void; onDone: () => void }) {
  const [typed, setTyped] = useState(''); const [busy, setBusy] = useState(false); const [error, setError] = useState('')
  const matches = typed.trim().toLowerCase() === customer.email.toLowerCase()
  const submit = async (event: FormEvent) => { event.preventDefault(); if (!matches) return; setBusy(true); setError(''); try { await customersApi.remove(customer.id, typed.trim()); onDone() } catch (caught) { setError(errorText(caught, 'The account was not deleted. Try again.')) } finally { setBusy(false) } }
  return <Dialog title={`Delete ${customer.full_name}'s account?`} onClose={onClose}>
    <form className="cu-delete" onSubmit={submit}>
      <p>This cannot be undone. Their profile, CV, Locks, applications, views and notifications are erased and their name and email are redacted. Payment records are kept for accounting.</p>
      <label>Type <strong>{customer.email}</strong> to confirm<input value={typed} onChange={event => setTyped(event.target.value)} autoComplete="off" spellCheck={false} /></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="pt-actions"><button type="button" className="button button-outline" onClick={onClose}>Cancel</button><button className="button cu-danger" disabled={!matches || busy}>{busy ? 'Deleting…' : 'Delete permanently'}</button></div>
    </form>
  </Dialog>
}
