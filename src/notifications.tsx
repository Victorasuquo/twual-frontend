// Workstream B owns this file: notification bell, drawer and email preferences for the Runner app.
import { useCallback, useEffect, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { ApiError } from './lib/api'
import { notificationsApi, notificationTarget } from './lib/api/notifications'
import type { EmailPreferenceKey, EmailPreferences, Notification } from './lib/api/notifications'
import { navigate } from './lib/router'
import { session } from './lib/session'
import './styles/notifications.css'

const POLL_MS = 60_000
const PAGE_SIZE = 20

function useSignedIn(): boolean {
  const [signedIn, setSignedIn] = useState(() => Boolean(session.access()))
  useEffect(() => session.subscribe(tokens => setSignedIn(Boolean(tokens?.access_token))), [])
  return signedIn
}

const message = (reason: unknown, fallback: string) => reason instanceof ApiError || reason instanceof Error ? reason.message || fallback : fallback

function timeAgo(iso: string): string {
  const seconds = Math.round((new Date(iso).getTime() - Date.now()) / 1000)
  if (!Number.isFinite(seconds)) return ''
  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
  const steps: [Intl.RelativeTimeFormatUnit, number][] = [['second', 60], ['minute', 60], ['hour', 24], ['day', 7], ['week', 4.35], ['month', 12], ['year', Infinity]]
  let value = seconds
  for (const [unit, size] of steps) { if (Math.abs(value) < size) return unit === 'second' ? 'just now' : rtf.format(Math.round(value), unit); value /= size }
  return ''
}

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),[tabindex]:not([tabindex="-1"])'

function BellIcon() { return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></svg> }

/** Self-contained bell: reads the session itself, polls the unread count while the tab is visible. */
export function NotificationBell() {
  const signedIn = useSignedIn()
  const [count, setCount] = useState(0); const [open, setOpen] = useState(false); const [items, setItems] = useState<Notification[]>([]); const [loading, setLoading] = useState(false); const [error, setError] = useState(''); const [hasMore, setHasMore] = useState(false); const [busy, setBusy] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null); const panelRef = useRef<HTMLDivElement>(null); const closeRef = useRef<HTMLButtonElement>(null)

  const refreshCount = useCallback(async () => { if (!session.access()) return; try { setCount((await notificationsApi.unreadCount()).count) } catch { /* keep the last known count; the next poll retries */ } }, [])

  useEffect(() => {
    if (!signedIn) { setCount(0); setItems([]); setOpen(false); return }
    void refreshCount()
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') void refreshCount() }, POLL_MS)
    const onVisible = () => { if (document.visibilityState === 'visible') void refreshCount() }
    document.addEventListener('visibilitychange', onVisible)
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', onVisible) }
  }, [signedIn, refreshCount])

  const load = useCallback(async (before?: string) => {
    setLoading(true); setError('')
    try { const page = await notificationsApi.list({ limit: PAGE_SIZE, before }); setItems(current => before ? [...current, ...page] : page); setHasMore(page.length === PAGE_SIZE) }
    catch (reason) { setError(message(reason, 'Could not load your notifications.')) } finally { setLoading(false) }
  }, [])

  const close = useCallback(() => { setOpen(false); window.setTimeout(() => buttonRef.current?.focus(), 0) }, [])
  useEffect(() => {
    if (!open) return
    void load(); void refreshCount()
    document.body.classList.add('modal-open'); closeRef.current?.focus()
    return () => document.body.classList.remove('modal-open')
  }, [open, load, refreshCount])

  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') { event.preventDefault(); close(); return }
    if (event.key !== 'Tab' || !panelRef.current) return
    const nodes = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)); if (!nodes.length) return
    const first = nodes[0]; const last = nodes[nodes.length - 1]
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() } else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
  }

  const openItem = async (item: Notification) => {
    if (!item.read_at) { setItems(current => current.map(entry => entry.id === item.id ? { ...entry, read_at: new Date().toISOString() } : entry)); setCount(current => Math.max(0, current - 1)); notificationsApi.markRead(item.id).catch(() => { void refreshCount() }) }
    setOpen(false); navigate(notificationTarget(item))
  }
  const markAll = async () => {
    setBusy(true); setError('')
    try { await notificationsApi.markAllRead(); const now = new Date().toISOString(); setItems(current => current.map(entry => entry.read_at ? entry : { ...entry, read_at: now })); setCount(0) }
    catch (reason) { setError(message(reason, 'Could not mark notifications as read.')) } finally { setBusy(false) }
  }

  if (!signedIn) return null
  const label = count ? `Notifications, ${count} unread` : 'Notifications'
  return <>
    <button ref={buttonRef} type="button" className="nb-bell" aria-label={label} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}><BellIcon />{count > 0 && <span className="nb-badge" aria-hidden="true">{count > 99 ? '99+' : count}</span>}</button>
    {open && createPortal(<div className="nb-overlay" onMouseDown={event => { if (event.target === event.currentTarget) close() }}>
      <div ref={panelRef} className="nb-drawer" role="dialog" aria-modal="true" aria-labelledby="nb-title" onKeyDown={onKeyDown}>
        <header className="nb-head"><div><p className="kicker">KEEP THE GOOD THINGS CLOSE</p><h2 id="nb-title">Notifications</h2></div><button ref={closeRef} type="button" className="nb-close" aria-label="Close notifications" onClick={close}>×</button></header>
        <div className="nb-actions"><button type="button" className="text-link" onClick={markAll} disabled={busy || !items.some(item => !item.read_at)}>{busy ? 'Marking…' : 'Mark all read'}</button><a className="text-link" href="/settings/notifications" onClick={() => setOpen(false)}>Email settings</a></div>
        {error && <p className="form-error nb-error" role="alert">{error} <button type="button" className="text-link" onClick={() => void load()}>Try again</button></p>}
        <div className="nb-list" aria-busy={loading}>
          {items.map(item => <button type="button" key={item.id} className={item.read_at ? 'nb-item' : 'nb-item nb-unread'} onClick={() => void openItem(item)}>{!item.read_at && <span className="nb-dot" aria-label="Unread" />}<span className="nb-type">{item.notification_type.replaceAll('_', ' ')}</span><strong>{item.title}</strong><span className="nb-body">{item.body}</span><time dateTime={item.created_at}>{timeAgo(item.created_at)}</time></button>)}
          {loading && <p className="nb-status" role="status">Loading notifications…</p>}
          {!loading && !error && !items.length && <div className="nb-empty"><h3>You're all caught up.</h3><p>Deadline reminders, application nudges and your weekly picks will show up here.</p></div>}
          {!loading && hasMore && <button type="button" className="button button-outline button-small nb-more" onClick={() => void load(items[items.length - 1]?.created_at)}>Load older</button>}
        </div>
      </div>
    </div>, document.body)}
  </>
}

const PREFERENCE_ROWS: { key: EmailPreferenceKey; title: string; copy: string }[] = [
  { key: 'deadline_reminders', title: 'Deadline and application reminders', copy: 'A heads-up 7 days and 1 day before a Locked opportunity closes, and a nudge when an application stalls.' },
  { key: 'opportunity_digest', title: 'Weekly picks and new-picks nudges', copy: 'Your top 5 matches every Monday, and a note when your daily picks refresh.' },
  { key: 'source_updates', title: 'Source updates', copy: 'News from organisations you follow or manage on Twual.' },
]

export function NotificationSettingsPage() {
  const signedIn = useSignedIn()
  const [prefs, setPrefs] = useState<EmailPreferences | null>(null); const [loading, setLoading] = useState(false); const [error, setError] = useState(''); const [status, setStatus] = useState(''); const [saving, setSaving] = useState<EmailPreferenceKey | null>(null)

  const load = useCallback(async () => { setLoading(true); setError(''); try { setPrefs(await notificationsApi.getPreferences()) } catch (reason) { setError(message(reason, 'Could not load your email preferences.')) } finally { setLoading(false) } }, [])
  useEffect(() => { if (signedIn) void load(); else setPrefs(null) }, [signedIn, load])

  const toggle = async (key: EmailPreferenceKey, value: boolean) => {
    if (!prefs) return
    const previous = prefs; setPrefs({ ...prefs, [key]: value }); setSaving(key); setStatus(''); setError('')
    try { const saved = await notificationsApi.updatePreferences({ [key]: value }); setPrefs({ transactional: saved.transactional, opportunity_digest: saved.opportunity_digest, deadline_reminders: saved.deadline_reminders, source_updates: saved.source_updates }); setStatus('Saved.') }
    catch (reason) { setPrefs(previous); setError(message(reason, 'Could not save that change. Try again.')) } finally { setSaving(null) }
  }

  return <main className="np-page">
    <nav className="nav wrap"><a className="wordmark" href="/" aria-label="Twual home"><span className="mark">t</span> twual</a><a className="text-link" href="/app">Back to your Line ↗</a></nav>
    <section className="np-shell wrap">
      <p className="kicker">EMAIL PREFERENCES</p><h1>Choose what<br /><em>reaches your inbox.</em></h1>
      {!signedIn ? <div className="np-card np-signin"><h2>Sign in to manage your emails</h2><p>Your email settings are tied to your Twual account. Used an unsubscribe link? That already worked, no sign-in needed.</p><a className="button button-dark" href="/app?mode=signin">Sign in ↗</a></div>
        : loading && !prefs ? <p className="np-status" role="status">Loading your preferences…</p>
        : !prefs ? <div className="np-card"><p className="form-error" role="alert">{error || 'Could not load your email preferences.'}</p><button type="button" className="button button-outline" onClick={() => void load()}>Try again</button></div>
        : <div className="np-card">
          <ul className="np-list">
            {PREFERENCE_ROWS.map(row => <li key={row.key} className="np-row"><div><label htmlFor={`np-${row.key}`}>{row.title}</label><p id={`np-${row.key}-copy`}>{row.copy}</p></div><input id={`np-${row.key}`} type="checkbox" role="switch" className="np-switch" aria-describedby={`np-${row.key}-copy`} checked={prefs[row.key]} disabled={saving === row.key} onChange={event => void toggle(row.key, event.target.checked)} /></li>)}
            <li className="np-row np-locked"><div><span className="np-label">Account and security</span><p>Email confirmation, password resets, invitations and Trustcore decisions. These always arrive.</p></div><span className="np-always">Always on</span></li>
          </ul>
          <p className="np-live" role="status" aria-live="polite">{status}</p>
          {error && <p className="form-error" role="alert">{error}</p>}
        </div>}
    </section>
  </main>
}
