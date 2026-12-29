// The Runner's application tracker: Locker (saved) and Trail (Moves) as one board/list with a detail drawer.
// Backend: GET /tracker, PATCH /trail/{id}, POST/DELETE /opportunities/{id}/lock, POST /opportunities/{id}/move.
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { DragEvent, ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { twualApi, type Move } from './lib/api'
import { errorMessage, isQuotaError, runnerApi, type ChecklistItem, type MoveStep, type TrackerItem, type TrackerMove, type TrackerResponse, type TrackerStage, type TrackerSummary } from './lib/api/runner'
import './styles/tracker.css'

type MoveStatus = TrackerMove['status']
type Filter = 'all' | 'locked' | 'closing' | 'progress' | 'submitted' | 'landed'
type Mode = 'board' | 'list'
export type TrackerFocus = 'locker' | 'trail' | null

const STAGES: TrackerStage[] = ['locked', 'planned', 'started', 'submitted', 'landed', 'withdrawn']
const MOVE_STAGES: MoveStatus[] = ['planned', 'started', 'submitted', 'landed', 'withdrawn']
const STAGE_LABEL: Record<TrackerStage, string> = { locked: 'Locked', planned: 'Planned', started: 'Started', submitted: 'Submitted', landed: 'Landed', withdrawn: 'Withdrawn' }
const STAGE_HINT: Record<TrackerStage, string> = { locked: 'Saved, not started', planned: 'You mean to apply', started: 'Working on it', submitted: 'Sent, waiting', landed: 'You got it', withdrawn: 'Not pursuing' }
const SETTLED = new Set<TrackerStage>(['submitted', 'landed', 'withdrawn'])
const FILTERS: [Filter, string][] = [['all', 'All'], ['locked', 'Locked'], ['closing', 'Closing soon'], ['progress', 'In progress'], ['submitted', 'Submitted'], ['landed', 'Landed']]
const MODE_KEY = 'twual.tracker.mode'
const MAX_ITEMS = 30
const noop = () => undefined

export const stageOf = (item: TrackerItem): TrackerStage => item.move?.status || 'locked'
const capitalise = (value: string) => value ? value[0].toUpperCase() + value.slice(1) : value
const initials = (value: string) => value.split(/\s+/).map(part => part[0]).join('').slice(0, 2).toUpperCase() || 'TW'
const tmpId = () => `tmp-${Math.random().toString(36).slice(2, 10)}`
const shortDate = (value: string) => new Date(value).toLocaleString('en-NG', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
const dateTime = (value?: string | null) => value ? new Date(value).toLocaleString('en-NG', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : ''

/** Mirrors app/tracker.py summarise() so counts move with optimistic updates. */
export function summarise(items: TrackerItem[]): TrackerSummary {
  const summary: TrackerSummary = { locked: 0, planned: 0, started: 0, submitted: 0, landed: 0, withdrawn: 0, active: 0, closing_this_week: 0, next_deadline: null }
  for (const item of items) {
    const stage = stageOf(item); summary[stage] += 1
    if (SETTLED.has(stage)) continue
    if (item.urgency === 'today' || item.urgency === 'this_week') summary.closing_this_week += 1
    const deadline = item.opportunity.deadline
    if (item.urgency !== 'closed' && deadline && (!summary.next_deadline || new Date(deadline) < new Date(summary.next_deadline.deadline))) summary.next_deadline = { opportunity_id: item.opportunity.id, title: item.opportunity.title, deadline }
  }
  summary.active = summary.planned + summary.started + summary.submitted
  return summary
}

const sortItems = (items: TrackerItem[]) => [...items].sort((a, b) => {
  const x = a.opportunity.deadline ? new Date(a.opportunity.deadline).getTime() : Infinity; const y = b.opportunity.deadline ? new Date(b.opportunity.deadline).getTime() : Infinity
  return x - y || a.opportunity.title.localeCompare(b.opportunity.title)
})

function countdown(deadline: string | null, now: number): string {
  if (!deadline) return 'Rolling'
  const ms = new Date(deadline).getTime() - now
  if (ms <= 0) return 'Closed'
  const minutes = Math.floor(ms / 60000); const hours = Math.floor(minutes / 60); const days = Math.floor(hours / 24)
  if (days >= 2) return `${days}d ${hours % 24}h`
  if (hours >= 1) return `${hours}h ${minutes % 60}m`
  return `${Math.max(1, minutes)}m`
}
function deadlineChip(item: TrackerItem, now: number): string {
  if (item.urgency === 'none') return 'Rolling deadline'
  if (item.urgency === 'closed') return 'Closed'
  const left = countdown(item.opportunity.deadline, now)
  return item.urgency === 'today' ? `Closes today · ${left}` : `${left} left`
}

function useNow(interval = 60000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), interval); return () => window.clearInterval(timer) }, [interval])
  return now
}

/** `datetime-local` value in the browser's own timezone. */
function localInput(value: Date | string | null | undefined): string {
  if (!value) return ''
  const date = new Date(value); const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}
function atNine(daysAhead: number, from = new Date()) { const date = new Date(from); date.setDate(date.getDate() + daysAhead); date.setHours(9, 0, 0, 0); return date }

export function TrailTimeline({ steps }: { steps: MoveStep[] }) {
  return <ol className="trail-timeline" aria-label="Move history">{steps.map(step => <li key={step.id}><b>{capitalise(step.status)}</b><time dateTime={step.created_at}>{dateTime(step.created_at)}</time>{step.notes && <p>{step.notes}</p>}</li>)}</ol>
}

function OrgLine({ item }: { item: TrackerItem }) {
  const org = item.opportunity.organisation; const name = org?.name || item.opportunity.source_name || 'Twual Source'
  return <div className="tk-org">{org?.logo_url ? <img src={org.logo_url} alt="" loading="lazy" /> : <span aria-hidden="true">{initials(name)}</span>}<strong>{name}</strong>{org?.verified && <b className="verified-tick" aria-label="Verified Source" title="Verified Source">✓</b>}<small>{item.opportunity.category}</small></div>
}

function Progress({ checklist }: { checklist: ChecklistItem[] }) {
  if (!checklist.length) return null
  const done = checklist.filter(entry => entry.done).length
  return <div className="tk-progress" aria-label={`Checklist ${done} of ${checklist.length} done`}><div aria-hidden="true"><i style={{ width: `${(done / checklist.length) * 100}%` }} /></div><span>{done}/{checklist.length}</span></div>
}

function StageSelect({ item, onStage, busy, refocus }: { item: TrackerItem; onStage: (stage: MoveStatus) => void; busy: boolean; refocus?: boolean }) {
  const stage = stageOf(item); const ref = useRef<HTMLSelectElement>(null)
  // A stage change moves the card to another column (a remount): keep keyboard focus on its control.
  useEffect(() => { if (refocus && !busy) ref.current?.focus() }, [refocus, stage, busy])
  return <label className="tk-stage"><span className="sr-only">Stage for {item.opportunity.title}</span><select ref={ref} value={stage} disabled={busy} onChange={event => onStage(event.target.value as MoveStatus)}>{stage === 'locked' && <option value="locked">Locked · not started</option>}{MOVE_STAGES.map(value => <option key={value} value={value}>{STAGE_LABEL[value]}</option>)}</select></label>
}

function TrackerCard({ item, now, busy, onOpen, onStage, row = false, refocus = false }: { item: TrackerItem; now: number; busy: boolean; onOpen: () => void; onStage: (stage: MoveStatus) => void; row?: boolean; refocus?: boolean }) {
  const remind = item.move?.remind_at && !item.move.reminder_sent_at ? item.move.remind_at : null
  const onDragStart = (event: DragEvent) => { event.dataTransfer.setData('text/plain', item.opportunity.id); event.dataTransfer.effectAllowed = 'move' }
  return <article className={`tk-card ${row ? 'tk-row' : ''} ${busy ? 'tk-busy' : ''}`} draggable={!row} onDragStart={row ? undefined : onDragStart} data-stage={stageOf(item)}>
    <OrgLine item={item} />
    <h3><button className="title-button" onClick={onOpen}>{item.opportunity.title}</button></h3>
    <div className="tk-chips"><span className={`tk-chip urg-${item.urgency}`}>{deadlineChip(item, now)}</span>{row && <span className="tk-chip tk-chip-stage">{STAGE_LABEL[stageOf(item)]}</span>}{remind && <span className="tk-chip tk-chip-remind" title="Reminder set"><span aria-hidden="true">⏰</span> {shortDate(remind)}</span>}</div>
    {item.move && <Progress checklist={item.move.checklist} />}
    <div className="tk-actions"><StageSelect item={item} onStage={onStage} busy={busy} refocus={refocus} /><a className="tk-apply" href={item.opportunity.application_url} target="_blank" rel="noopener noreferrer" onClick={() => void twualApi.recordEvent('', item.opportunity.id, 'click').catch(noop)}>Apply ↗<span className="sr-only"> (opens the official site)</span></a><button className="tk-details" onClick={onOpen} aria-label={`Open details for ${item.opportunity.title}`}>Details</button></div>
  </article>
}

function SummaryStrip({ summary, now, onOpen }: { summary: TrackerSummary; now: number; onOpen: (id: string) => void }) {
  const next = summary.next_deadline
  return <section className="tk-summary" aria-label="Tracker summary">
    <ul className="tk-counts">{STAGES.filter(stage => stage !== 'withdrawn').map(stage => <li key={stage} data-stage={stage}><b>{summary[stage]}</b><span>{STAGE_LABEL[stage]}</span></li>)}</ul>
    <div className={`tk-closing ${summary.closing_this_week ? 'hot' : ''}`}><b>{summary.closing_this_week}</b><span>closing this week</span></div>
    <div className="tk-next">{next ? <><small>NEXT DEADLINE</small><button className="title-button" onClick={() => onOpen(next.opportunity_id)}>{next.title}</button><span className="tk-countdown" aria-label={`Closes in ${countdown(next.deadline, now)}`}>{countdown(next.deadline, now)}</span></> : <><small>NEXT DEADLINE</small><strong>Nothing due</strong><span className="tk-countdown">—</span></>}</div>
  </section>
}

function Skeleton() {
  return <div className="tk-skeleton" aria-busy="true" aria-label="Loading your tracker"><div className="tk-summary tk-ghost" /><div className="tk-board">{[0, 1, 2].map(column => <div className="tk-column" key={column}><div className="tk-ghost tk-ghost-head" /><div className="tk-ghost tk-ghost-card" /><div className="tk-ghost tk-ghost-card" /></div>)}</div></div>
}

type Actions = {
  stage: (item: TrackerItem, stage: MoveStatus) => void
  unlock: (item: TrackerItem) => void
  checklist: (id: string, next: ChecklistItem[]) => void
  save: (id: string, patch: { notes?: string | null; remind_at?: string | null }) => Promise<boolean>
}

function ChecklistEditor({ item, onChange }: { item: TrackerItem; onChange: (next: ChecklistItem[]) => void }) {
  const list = item.move?.checklist || []; const [draft, setDraft] = useState(''); const [editing, setEditing] = useState<string | null>(null); const [label, setLabel] = useState('')
  const add = (event: FormEvent) => { event.preventDefault(); const text = draft.trim().slice(0, 120); if (!text || list.length >= MAX_ITEMS) return; onChange([...list, { id: tmpId(), label: text, done: false }]); setDraft('') }
  const rename = (id: string) => { const text = label.trim().slice(0, 120); setEditing(null); if (text && text !== list.find(entry => entry.id === id)?.label) onChange(list.map(entry => entry.id === id ? { ...entry, label: text } : entry)) }
  return <div className="tk-checklist">
    <div className="tk-section-head"><h3>Checklist</h3><Progress checklist={list} /></div>
    {list.length ? <ul>{list.map(entry => <li key={entry.id} className={entry.done ? 'done' : ''}>
      {editing === entry.id ? <form className="tk-rename" onSubmit={event => { event.preventDefault(); rename(entry.id) }}><label className="sr-only" htmlFor={`rename-${entry.id}`}>Rename checklist item</label><input id={`rename-${entry.id}`} autoFocus value={label} maxLength={120} onChange={event => setLabel(event.target.value)} onBlur={() => rename(entry.id)} onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); setEditing(null) } }} /></form>
        : <label className="tk-check"><input type="checkbox" checked={entry.done} onChange={() => onChange(list.map(other => other.id === entry.id ? { ...other, done: !other.done } : other))} /><span>{entry.label}</span></label>}
      {editing !== entry.id && <button className="tk-icon" onClick={() => { setEditing(entry.id); setLabel(entry.label) }} aria-label={`Rename ${entry.label}`}>✎</button>}
      <button className="tk-icon" onClick={() => onChange(list.filter(other => other.id !== entry.id))} aria-label={`Remove ${entry.label}`}>×</button>
    </li>)}</ul> : <p className="tk-muted">No steps yet. Add what you need to do.</p>}
    <form className="tk-add" onSubmit={add}><label className="sr-only" htmlFor="tk-add-item">Add a checklist item</label><input id="tk-add-item" value={draft} maxLength={120} onChange={event => setDraft(event.target.value)} placeholder={list.length >= MAX_ITEMS ? 'Checklist is full (30 items)' : 'Add a step, e.g. Ask for a reference'} disabled={list.length >= MAX_ITEMS} /><button className="button button-small button-dark" disabled={!draft.trim() || list.length >= MAX_ITEMS}>Add</button></form>
  </div>
}

function ReminderEditor({ item, onSave }: { item: TrackerItem; onSave: (value: string | null) => Promise<boolean> }) {
  const move = item.move!; const [value, setValue] = useState(localInput(move.remind_at)); const [error, setError] = useState('')
  useEffect(() => { setValue(localInput(move.remind_at)) }, [move.remind_at])
  const deadline = item.opportunity.deadline ? new Date(item.opportunity.deadline) : null
  const weekBefore = deadline ? atNine(-7, deadline) : null
  const soonest = Date.now() + 5 * 60000; const latest = Date.now() + 365 * 86400000
  const picks: [string, Date | null][] = [['Tomorrow, 9am', atNine(1)], ['In 3 days', atNine(3)], ['A week before the deadline', weekBefore && weekBefore.getTime() > soonest ? weekBefore : null]]
  const set = async (date: Date | null) => { setError(''); if (date && (date.getTime() <= Date.now() || date.getTime() > latest)) return setError('Pick a time in the future, within a year.'); await onSave(date ? date.toISOString() : null) }
  return <div className="tk-reminder">
    <div className="tk-section-head"><h3>Reminder</h3>{move.remind_at && <span className="tk-muted">{move.reminder_sent_at ? 'Sent' : 'Set for'} {shortDate(move.remind_at)}</span>}</div>
    <div className="tk-picks" role="group" aria-label="Quick reminder times">{picks.map(([label, date]) => <button key={label} className="tk-pick" disabled={!date} onClick={() => void set(date)} title={date ? shortDate(date.toISOString()) : 'No deadline a week out'}>{label}</button>)}</div>
    <form className="tk-remind-form" onSubmit={event => { event.preventDefault(); void set(value ? new Date(value) : null) }}><label htmlFor="tk-remind-at">Pick a date and time</label><div><input id="tk-remind-at" type="datetime-local" value={value} min={localInput(new Date(soonest))} max={localInput(new Date(latest))} onChange={event => setValue(event.target.value)} /><button className="button button-small button-dark" disabled={!value}>Set</button>{move.remind_at && <button type="button" className="button button-small button-outline" onClick={() => void set(null)}>Clear</button>}</div></form>
    {error && <p className="form-error" role="alert">{error}</p>}
    <p className="tk-muted">We send an in-app notification and an email (if reminder emails are on).</p>
  </div>
}

function TrackerDrawer({ item, busy, actions, historyVersion, onClose, onOpenListing }: { item: TrackerItem; busy: boolean; actions: Actions; historyVersion: number; onClose: () => void; onOpenListing: (id: string) => void }) {
  const id = item.opportunity.id; const move = item.move; const stage = stageOf(item)
  const panel = useRef<HTMLElement>(null); const [notes, setNotes] = useState(move?.notes || ''); const [noteState, setNoteState] = useState<'' | 'saving' | 'saved' | 'error'>('')
  const pending = useRef<string | null>(null); const [history, setHistory] = useState<MoveStep[] | null>(null)
  const saveRef = useRef(actions.save); saveRef.current = actions.save
  const flushNotes = useCallback(async () => { const text = pending.current; if (text === null) return; pending.current = null; setNoteState('saving'); setNoteState(await saveRef.current(id, { notes: text.trim() || null }) ? 'saved' : 'error') }, [id])
  useEffect(() => { setNotes(move?.notes || ''); setNoteState('') }, [id, Boolean(move)])
  useEffect(() => { if (pending.current === null) return; const timer = window.setTimeout(() => void flushNotes(), 800); return () => window.clearTimeout(timer) }, [notes, flushNotes])
  useEffect(() => () => { void flushNotes() }, [flushNotes])
  useEffect(() => { if (!move) { setHistory(null); return } let active = true; runnerApi.trailHistory(id).then(steps => active && setHistory(steps)).catch(() => active && setHistory([])); return () => { active = false } }, [id, Boolean(move), historyVersion])
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    panel.current?.querySelector<HTMLElement>('.tk-drawer-close')?.focus(); document.body.classList.add('modal-open')
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { onClose(); return }
      if (event.key !== 'Tab' || !panel.current) return
      const focusable = [...panel.current.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea')]
      if (!focusable.length) return
      const first = focusable[0]; const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() } else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('keydown', onKey); document.body.classList.remove('modal-open'); previous?.focus?.() }
  }, [])
  // Portalled to <body>: an animated (transformed) ancestor would otherwise become the fixed backdrop's containing block.
  return createPortal(<div className="tk-backdrop" role="presentation" onMouseDown={onClose}>
    <aside ref={panel} className="tk-drawer" role="dialog" aria-modal="true" aria-labelledby="tk-drawer-title" onMouseDown={event => event.stopPropagation()}>
      <header className="tk-drawer-head"><OrgLine item={item} /><button className="tk-drawer-close dialog-close" onClick={onClose} aria-label="Close details">×</button></header>
      <p className="kicker">{STAGE_LABEL[stage].toUpperCase()} · {item.opportunity.location}</p>
      <h2 id="tk-drawer-title">{item.opportunity.title}</h2>
      <div className="tk-chips"><span className={`tk-chip urg-${item.urgency}`}>{deadlineChip(item, Date.now())}</span>{item.opportunity.deadline && <span className="tk-chip">Closes {shortDate(item.opportunity.deadline)}</span>}</div>
      <div className="tk-drawer-actions"><a className="button button-accent" href={item.opportunity.application_url} target="_blank" rel="noopener noreferrer" onClick={() => void twualApi.recordEvent('', id, 'click').catch(noop)}>Apply on official site ↗</a>{item.urgency !== 'closed' && <button className="button button-outline" onClick={() => onOpenListing(id)}>Full listing</button>}</div>
      <fieldset className="tk-stages" disabled={busy}><legend>Stage</legend>{MOVE_STAGES.map(value => <label key={value} className={stage === value ? 'active' : ''}><input type="radio" name="tk-stage" value={value} checked={stage === value} onChange={() => actions.stage(item, value)} /><span>{STAGE_LABEL[value]}</span></label>)}</fieldset>
      {move?.id === 'pending' ? <p className="tk-muted" aria-busy="true">Starting your tracker for this one…</p> : !move ? <div className="tk-start"><p>This one is in your Locker. Pick a stage above to start tracking it: you get a checklist built from its requirements, notes and a reminder.</p><button className="button button-dark" disabled={busy} onClick={() => actions.stage(item, 'planned')}>{busy ? 'Starting…' : 'Plan this application'}</button></div> : <>
        <ChecklistEditor item={item} onChange={next => actions.checklist(id, next)} />
        <div className="tk-notes"><div className="tk-section-head"><h3><label htmlFor="tk-notes">Notes</label></h3><span className="tk-muted" role="status">{noteState === 'saving' ? 'Saving…' : noteState === 'saved' ? 'Saved' : noteState === 'error' ? <>Not saved. <button className="text-link" onClick={() => { pending.current = notes; void flushNotes() }}>Retry</button></> : ''}</span></div><textarea id="tk-notes" rows={4} maxLength={2000} value={notes} placeholder="Next action, contacts, what you submitted…" onChange={event => { setNotes(event.target.value); pending.current = event.target.value; setNoteState('') }} onBlur={() => void flushNotes()} /></div>
        <ReminderEditor item={item} onSave={value => actions.save(id, { remind_at: value })} />
        <div className="tk-history"><h3>History</h3>{history === null ? <p className="tk-muted">Loading…</p> : history.length ? <TrailTimeline steps={history} /> : <p className="tk-muted">No steps yet.</p>}</div>
      </>}
      {item.locked && <div className="tk-unlock"><button className="text-link" disabled={busy} onClick={() => actions.unlock(item)}>Unlock (remove from Locker)</button>{move && <small>Its Move stays on your tracker.</small>}</div>}
    </aside>
  </div>, document.body)
}

type Sync = { local: ChecklistItem[]; confirmed: ChecklistItem[]; inflight: boolean; dirty: boolean }

export function TrackerView({ data, error, focus, onReload, setData, onOpenListing, onQuota }: { data: TrackerResponse | null; error: string; focus: TrackerFocus; onReload: () => void; setData: (update: (current: TrackerResponse) => TrackerResponse) => void; onOpenListing: (id: string) => void; onQuota: () => void }) {
  const now = useNow()
  const [mode, setModeState] = useState<Mode>(() => focus === 'locker' ? 'list' : focus === 'trail' ? 'board' : (localStorage.getItem(MODE_KEY) as Mode) || 'board')
  const [filter, setFilter] = useState<Filter>(focus === 'locker' ? 'locked' : 'all'); const [showWithdrawn, setShowWithdrawn] = useState(false)
  const [openId, setOpenId] = useState<string | null>(() => new URLSearchParams(window.location.search).get('open'))
  const [busy, setBusy] = useState<Record<string, boolean>>({}); const [toast, setToast] = useState<ReactNode>(''); const [historyVersion, setHistoryVersion] = useState(0); const [dropTarget, setDropTarget] = useState<TrackerStage | null>(null)
  const syncs = useRef(new Map<string, Sync>()); const [refocus, setRefocus] = useState<string | null>(null)
  const setMode = (next: Mode) => { setModeState(next); try { localStorage.setItem(MODE_KEY, next) } catch { /* private mode */ } }
  useEffect(() => { const onPop = () => setOpenId(new URLSearchParams(window.location.search).get('open')); window.addEventListener('popstate', onPop); return () => window.removeEventListener('popstate', onPop) }, [])
  useEffect(() => { if (!toast) return; const timer = window.setTimeout(() => setToast(''), 6000); return () => window.clearTimeout(timer) }, [toast])

  const update = useCallback((id: string, change: (item: TrackerItem) => TrackerItem | null) => setData(current => { const items = current.items.flatMap(item => { if (item.opportunity.id !== id) return [item]; const next = change(item); return next ? [next] : [] }); return { items, summary: summarise(items) } }), [setData])
  const restore = (item: TrackerItem) => setData(current => { const items = sortItems([...current.items.filter(other => other.opportunity.id !== item.opportunity.id), item]); return { items, summary: summarise(items) } })
  const setBusyFor = (id: string, value: boolean) => setBusy(current => ({ ...current, [id]: value }))
  /** Server fields win; checklist and notes stay local (the Runner may have typed since). */
  const mergeServer = (id: string, server: TrackerItem) => update(id, item => ({ ...server, move: server.move ? { ...server.move, checklist: item.move?.checklist ?? server.move.checklist, notes: item.move ? item.move.notes : server.move.notes } : null }))
  const fromMove = (move: Move): TrackerMove => ({ id: move.id, status: move.status as MoveStatus, notes: move.notes ?? null, updated_at: move.updated_at ?? null, remind_at: move.remind_at ?? null, reminder_sent_at: null, checklist: move.checklist ?? [] })

  const stage = async (item: TrackerItem, next: MoveStatus) => {
    const id = item.opportunity.id; const before = item.move
    if (before?.status === next || busy[id]) return
    setBusyFor(id, true)
    update(id, current => ({ ...current, move: current.move ? { ...current.move, status: next } : { id: 'pending', status: next, notes: null, updated_at: null, remind_at: null, reminder_sent_at: null, checklist: [] } }))
    try {
      if (before) mergeServer(id, await runnerApi.updateTrail(id, { status: next }))
      else { const created = await twualApi.move('', id, { status: next }); update(id, current => ({ ...current, move: fromMove(created) })) }
      setHistoryVersion(value => value + 1)
    } catch (reason) {
      update(id, current => ({ ...current, move: before ? (current.move ? { ...current.move, status: before.status } : before) : null }))
      if (isQuotaError(reason)) { onQuota(); setToast(<>You have opened today's free picks, so this could not start. <a href="/app/billing">Go Pro ↗</a></>) } else setToast(errorMessage(reason, 'Could not change the stage. Nothing was saved.'))
    } finally { setBusyFor(id, false) }
  }

  const unlock = async (item: TrackerItem) => {
    const id = item.opportunity.id; setBusyFor(id, true)
    update(id, current => current.move ? { ...current, locked: false, locked_at: null } : null)
    if (!item.move) setOpenId(null)
    try { await twualApi.unlock('', id) } catch (reason) { restore(item); setToast(errorMessage(reason, 'Could not unlock this. It is still in your Locker.')) } finally { setBusyFor(id, false) }
  }

  const flush = async (id: string) => {
    const entry = syncs.current.get(id); if (!entry || entry.inflight || !entry.dirty) return
    entry.inflight = true; entry.dirty = false; const sent = entry.local
    try {
      const server = await runnerApi.updateTrail(id, { checklist: sent.map(({ id: itemId, label, done }) => ({ id: itemId.startsWith('tmp-') ? null : itemId, label, done })) })
      const confirmed = server.move?.checklist ?? []; const ids = new Map(sent.map((entryItem, index) => [entryItem.id, confirmed[index]?.id]))
      entry.confirmed = confirmed; entry.local = entry.local.map(entryItem => entryItem.id.startsWith('tmp-') && ids.get(entryItem.id) ? { ...entryItem, id: ids.get(entryItem.id)! } : entryItem)
      const local = entry.local; update(id, item => item.move ? { ...item, move: { ...item.move, checklist: local, updated_at: server.move?.updated_at ?? item.move.updated_at } } : item)
    } catch (reason) {
      entry.dirty = false; entry.local = entry.confirmed; const confirmed = entry.confirmed
      update(id, item => item.move ? { ...item, move: { ...item.move, checklist: confirmed } } : item)
      setToast(errorMessage(reason, 'Could not save your checklist. It was put back.'))
    } finally { entry.inflight = false; if (entry.dirty) void flush(id) }
  }
  const checklist = (id: string, next: ChecklistItem[]) => {
    const current = data?.items.find(item => item.opportunity.id === id)?.move?.checklist ?? []
    let entry = syncs.current.get(id); if (!entry) { entry = { local: current, confirmed: current.filter(item => !item.id.startsWith('tmp-')), inflight: false, dirty: false }; syncs.current.set(id, entry) }
    entry.local = next.slice(0, MAX_ITEMS); entry.dirty = true
    const local = entry.local; update(id, item => item.move ? { ...item, move: { ...item.move, checklist: local } } : item)
    void flush(id)
  }

  const save = async (id: string, patch: { notes?: string | null; remind_at?: string | null }) => {
    const before = data?.items.find(item => item.opportunity.id === id)?.move; if (!before) return false
    update(id, item => item.move ? { ...item, move: { ...item.move, ...patch, ...('remind_at' in patch ? { reminder_sent_at: null } : {}) } } : item)
    try {
      const server = await runnerApi.updateTrail(id, patch)
      update(id, item => item.move && server.move ? { ...item, move: { ...item.move, remind_at: server.move.remind_at, reminder_sent_at: server.move.reminder_sent_at, updated_at: server.move.updated_at } } : item)
      return true
    } catch (reason) {
      update(id, item => item.move ? { ...item, move: { ...item.move, ...('notes' in patch ? { notes: before.notes } : {}), ...('remind_at' in patch ? { remind_at: before.remind_at, reminder_sent_at: before.reminder_sent_at } : {}) } } : item)
      setToast(errorMessage(reason, 'Could not save that change.'))
      return false
    }
  }
  const actions: Actions = { stage: (item, next) => void stage(item, next), unlock: item => void unlock(item), checklist, save }

  const items = data?.items ?? []
  const visible = useMemo(() => items.filter(item => {
    const itemStage = stageOf(item)
    if (filter === 'locked') return itemStage === 'locked'
    if (filter === 'closing') return !SETTLED.has(itemStage) && (item.urgency === 'today' || item.urgency === 'this_week')
    if (filter === 'progress') return itemStage === 'planned' || itemStage === 'started'
    if (filter === 'submitted') return itemStage === 'submitted'
    if (filter === 'landed') return itemStage === 'landed'
    return true
  }), [items, filter])
  const open = (id: string) => { setOpenId(id); const url = new URL(window.location.href); url.searchParams.set('open', id); window.history.replaceState(null, '', url.pathname + url.search) }
  const close = () => { setOpenId(null); const url = new URL(window.location.href); if (url.searchParams.has('open')) { url.searchParams.delete('open'); window.history.replaceState(null, '', url.pathname + url.search) } }
  const openItem = openId ? items.find(item => item.opportunity.id === openId) : undefined

  if (!data) return error ? <div className="runner-empty rich-empty" role="alert"><span className="empty-orbit">t</span><h2>Your tracker did not load.</h2><p>{error}</p><button className="button button-dark" onClick={onReload}>Try again</button></div> : <Skeleton />
  if (!items.length) return <div className="runner-empty rich-empty tk-empty"><span className="empty-orbit">t</span><h2>Your tracker starts with one Lock.</h2><p>Lock an opportunity on The Line to save it here. Give it a stage and Twual builds a checklist from its requirements, keeps your notes and reminds you before it closes.</p><a className="button button-dark" href="/app">Browse The Line ↗</a></div>

  const columns = STAGES.filter(value => value !== 'withdrawn' || showWithdrawn)
  const drop = (target: TrackerStage) => (event: DragEvent) => { event.preventDefault(); setDropTarget(null); const id = event.dataTransfer.getData('text/plain'); const item = items.find(entry => entry.opportunity.id === id); if (item && target !== 'locked') void stage(item, target as MoveStatus) }
  return <div className="tracker">
    <SummaryStrip summary={data.summary} now={now} onOpen={open} />
    <div className="tk-toolbar">
      <div className="tk-modes" role="group" aria-label="Tracker layout"><button aria-pressed={mode === 'board'} className={mode === 'board' ? 'active' : ''} onClick={() => setMode('board')}>Board</button><button aria-pressed={mode === 'list'} className={mode === 'list' ? 'active' : ''} onClick={() => setMode('list')}>List</button></div>
      {mode === 'board' ? <label className="toggle-label"><input type="checkbox" checked={showWithdrawn} onChange={event => setShowWithdrawn(event.target.checked)} /> Show withdrawn ({data.summary.withdrawn})</label>
        : <div className="tk-filters line-filters" role="group" aria-label="Filter applications">{FILTERS.map(([value, label]) => <button key={value} className={filter === value ? 'line-filter active' : 'line-filter'} aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}</button>)}</div>}
    </div>
    {toast && <p className="tk-toast" role="alert">{toast} <button className="text-link" onClick={() => setToast('')}>Dismiss</button></p>}
    {mode === 'board' ? <div className="tk-board" role="region" aria-label="Application board" tabIndex={0}>{columns.map(column => { const cards = items.filter(item => stageOf(item) === column); return <section key={column} className={`tk-column ${dropTarget === column ? 'tk-drop' : ''}`} aria-label={`${STAGE_LABEL[column]}: ${cards.length}`} data-stage={column} onDragOver={column === 'locked' ? undefined : event => { event.preventDefault(); setDropTarget(column) }} onDragLeave={() => setDropTarget(current => current === column ? null : current)} onDrop={column === 'locked' ? undefined : drop(column)}>
      <header><h2>{STAGE_LABEL[column]}</h2><b>{cards.length}</b><small>{STAGE_HINT[column]}</small></header>
      {cards.length ? cards.map(item => <TrackerCard key={item.opportunity.id} item={item} now={now} busy={Boolean(busy[item.opportunity.id])} refocus={refocus === item.opportunity.id} onOpen={() => open(item.opportunity.id)} onStage={next => { setRefocus(item.opportunity.id); void stage(item, next) }} />) : <p className="tk-column-empty">{column === 'locked' ? 'Lock from The Line to save here.' : 'Nothing here yet.'}</p>}
    </section> })}</div>
      : <div className="tk-list">{visible.length ? visible.map(item => <TrackerCard row key={item.opportunity.id} item={item} now={now} busy={Boolean(busy[item.opportunity.id])} onOpen={() => open(item.opportunity.id)} onStage={next => void stage(item, next)} />) : <div className="runner-empty"><h2>Nothing matches this filter.</h2><p>Try another filter, or show everything.</p><button className="button button-dark" onClick={() => setFilter('all')}>Show all</button></div>}</div>}
    {openItem && <TrackerDrawer key={openItem.opportunity.id} item={openItem} busy={Boolean(busy[openItem.opportunity.id])} actions={actions} historyVersion={historyVersion} onClose={close} onOpenListing={id => { close(); onOpenListing(id) }} />}
  </div>
}
