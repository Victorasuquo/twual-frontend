// Organisation portal (/partners/dashboard, /partners/onboard, /partners/accept) plus the shared
// workspace primitives (dialogs, drawers, auth panel, image cropper, viewer drawers) that admin.tsx reuses.
import { FormEvent, KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent, ReactNode, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { API_URL, ApiError, twualApi, type MeResponse } from './lib/api'
import { session } from './lib/session'
import { navigate } from './lib/router'
import { EVIDENCE_TYPES, ORG_TYPES, FALLBACK_CATEGORIES, evidenceLabel, orgReason, orgTypeLabel, orgsApi, parseReelUrl, type EvidenceType, type InvitationPreview, type ManagedReel, type MemberRole, type OrgInvitation, type OpportunityInput, type OpportunityViewers, type Org, type OrgEvidence, type OrgMember, type OrgOpportunity, type OrgSocialKey, type ReelOrientation, type ReelViewers, type SourceAnalytics, type SourceReelAnalytics, type TaxonomyCategory } from './lib/api/orgs'
import './styles/source.css'

// ---------------------------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------------------------
export const errorText = (reason: unknown, fallback: string) => reason instanceof Error && reason.message ? reason.message : fallback
export const fmtNumber = (value: number | null | undefined) => value === null || value === undefined ? '—' : new Intl.NumberFormat('en-NG').format(value)
export const fmtDate = (value: string | null | undefined, withTime = false) => { if (!value) return '—'; const date = new Date(value); return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('en-GB', withTime ? { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short', year: 'numeric' }) }
export const fmtDuration = (seconds: number | null | undefined) => { if (!seconds) return '0s'; const s = Math.round(seconds); const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60); return h ? `${h}h ${m}m` : m ? `${m}m ${s % 60}s` : `${s}s` }
export const fmtPercent = (value: number | null | undefined) => value === null || value === undefined ? '—' : `${Math.round((value > 1 ? value : value * 100))}%`
const toDateInput = (iso: string | null | undefined) => { if (!iso) return ''; const d = new Date(iso); if (Number.isNaN(d.getTime())) return ''; const pad = (n: number) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }
const fromDateInput = (value: string) => value ? new Date(`${value}T23:59:00`).toISOString() : null
const ORG_KEY = 'twual_portal_org'
const article = (word: string) => /^[aeiou]/i.test(word) ? 'an' : 'a'

export function useSignedIn() {
  const [signedIn, setSignedIn] = useState(() => Boolean(session.access()))
  useEffect(() => session.subscribe(tokens => setSignedIn(Boolean(tokens?.access_token))), [])
  return signedIn
}

export function Mark() { return <span className="mark" aria-hidden="true">t</span> }

/** Modal focus handling: focus the first control, trap Tab, close on Escape, restore focus on unmount. */
function useModal(onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null)
  const close = useRef(onClose); close.current = onClose
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    const panel = ref.current
    const focusable = () => Array.from(panel?.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])') ?? [])
    const first = focusable().find(element => !element.classList.contains('pt-close')) ?? focusable()[0]
    first?.focus()
    document.body.classList.add('modal-open')
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.stopPropagation(); close.current(); return }
      if (event.key !== 'Tab') return
      const items = focusable(); if (!items.length) return
      const [head, tail] = [items[0], items[items.length - 1]]
      if (event.shiftKey && document.activeElement === head) { event.preventDefault(); tail.focus() } else if (!event.shiftKey && document.activeElement === tail) { event.preventDefault(); head.focus() }
    }
    panel?.addEventListener('keydown', onKey)
    return () => { panel?.removeEventListener('keydown', onKey); if (!document.querySelector('.pt-scrim')) document.body.classList.remove('modal-open'); previous?.focus?.() }
  }, [])
  return ref
}

export function Dialog({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useModal(onClose); const id = useId()
  return <div className="pt-scrim" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}><div ref={ref} className={`pt-dialog${wide ? ' pt-dialog-wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby={id}><button type="button" className="pt-close" onClick={onClose} aria-label="Close">×</button><h2 id={id}>{title}</h2>{children}</div></div>
}

export function Drawer({ title, subtitle, onClose, children }: { title: string; subtitle?: string; onClose: () => void; children: ReactNode }) {
  const ref = useModal(onClose); const id = useId()
  return <div className="pt-scrim pt-scrim-drawer" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}><div ref={ref} className="pt-drawer" role="dialog" aria-modal="true" aria-labelledby={id}><header><div>{subtitle && <p className="pt-eyebrow">{subtitle}</p>}<h2 id={id}>{title}</h2></div><button type="button" className="pt-close" onClick={onClose} aria-label="Close">×</button></header><div className="pt-drawer-body">{children}</div></div></div>
}

/** Accessible confirmation, optionally collecting a reason. Never uses window.confirm/prompt. */
export function ConfirmDialog({ title, body, confirmLabel, danger = false, reason, onConfirm, onClose }: { title: string; body: ReactNode; confirmLabel: string; danger?: boolean; reason?: { label: string; placeholder?: string; min?: number }; onConfirm: (reason: string) => Promise<void>; onClose: () => void }) {
  const [text, setText] = useState(''); const [busy, setBusy] = useState(false); const [error, setError] = useState('')
  const min = reason?.min ?? 3
  const submit = async (event: FormEvent) => { event.preventDefault(); if (reason && text.trim().length < min) { setError(`Write at least ${min} characters so the organisation knows what to fix.`); return } setBusy(true); setError(''); try { await onConfirm(text.trim()); onClose() } catch (caught) { setError(errorText(caught, 'That did not go through. Try again.')) } finally { setBusy(false) } }
  return <Dialog title={title} onClose={onClose}><form className="pt-form" onSubmit={submit}><div className="pt-dialog-copy">{body}</div>{reason && <label>{reason.label}<textarea rows={4} value={text} onChange={event => setText(event.target.value)} placeholder={reason.placeholder} required minLength={min} maxLength={1000} /></label>}{error && <p className="pt-error" role="alert">{error}</p>}<div className="pt-actions"><button type="button" className="button button-outline" onClick={onClose}>Cancel</button><button className={`button ${danger ? 'pt-button-danger' : 'button-dark'}`} disabled={busy}>{busy ? 'Working…' : confirmLabel}</button></div></form></Dialog>
}

const STATUS_LABELS: Record<string, string> = { draft: 'Draft', pending_review: 'In review', pending: 'Pending', published: 'Live', active: 'Active', paused: 'Paused', rejected: 'Rejected', expired: 'Expired', suspended: 'Suspended', verified: 'Verified', open: 'Open', resolved: 'Resolved', accepted: 'Accepted', submitted: 'Submitted', approved: 'Approved' }
export function StatusChip({ status }: { status: string }) { const key = status.toLowerCase(); return <span className={`pt-chip pt-chip-${key}`}>{STATUS_LABELS[key] ?? key.replaceAll('_', ' ')}</span> }

export function VerifiedSeal({ label = 'Verified Source' }: { label?: string }) { return <span className="pt-seal"><span className="pt-seal-mark" aria-hidden="true">✓</span>{label}</span> }

export function Loading({ label = 'Loading' }: { label?: string }) { return <div className="pt-loading" role="status" aria-live="polite"><span className="pt-spinner" aria-hidden="true" />{label}…</div> }
export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) { return <div className="pt-state pt-state-error" role="alert"><h3>That did not load</h3><p>{message}</p>{onRetry && <button className="button button-outline button-small" onClick={onRetry}>Try again</button>}</div> }
export function EmptyState({ title, body, action }: { title: string; body: ReactNode; action?: ReactNode }) { return <div className="pt-state"><h3>{title}</h3><p>{body}</p>{action}</div> }

/** Small loader hook: data, error, reload. */
export function useLoad<T>(loader: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null); const [error, setError] = useState(''); const [loading, setLoading] = useState(true); const [tick, setTick] = useState(0)
  useEffect(() => { let live = true; setLoading(true); setError(''); loader().then(result => { if (live) setData(result) }).catch(caught => { if (live) setError(errorText(caught, 'Something went wrong while loading.')) }).finally(() => { if (live) setLoading(false) }); return () => { live = false } }, [...deps, tick]) // eslint-disable-line react-hooks/exhaustive-deps
  return { data, setData, error, loading, reload: () => setTick(value => value + 1) }
}

// ---------------------------------------------------------------------------------------------
// Auth panel (shared with admin)
// ---------------------------------------------------------------------------------------------
export function PortalAuth({ title, intro, redirect, allowSignup = true, initialTab = 'signin', aside }: { title: string; intro: string; redirect: string; allowSignup?: boolean; initialTab?: 'signin' | 'signup'; aside?: ReactNode }) {
  const [tab, setTab] = useState<'signin' | 'signup'>(allowSignup ? initialTab : 'signin')
  const [name, setName] = useState(''); const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [terms, setTerms] = useState(false)
  const [busy, setBusy] = useState(false); const [error, setError] = useState('')
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setError('')
    if (tab === 'signup' && !terms) { setError('Accept the Terms and Privacy Policy to create an account.'); return }
    setBusy(true)
    try {
      const tokens = tab === 'signin' ? await twualApi.login({ email: email.trim(), password }) : await twualApi.register({ email: email.trim(), full_name: name.trim(), password, accept_terms: true } as Parameters<typeof twualApi.register>[0])
      session.set({ access_token: tokens.access_token, refresh_token: tokens.refresh_token ?? '' })
    } catch (caught) { setError(errorText(caught, tab === 'signin' ? 'Could not sign in.' : 'Could not create your account.')) } finally { setBusy(false) }
  }
  const google = () => { window.location.href = `${API_URL}/auth/google/start?redirect=${encodeURIComponent(redirect)}` }
  return <main className="pt-auth"><a className="wordmark" href="/" aria-label="Twual home"><Mark /> twual</a><section className="pt-auth-card"><h1>{title}</h1><p className="pt-auth-intro">{intro}</p>{allowSignup && <div className="pt-segment" role="tablist" aria-label="Account"><button role="tab" type="button" aria-selected={tab === 'signin'} className={tab === 'signin' ? 'selected' : ''} onClick={() => { setTab('signin'); setError('') }}>Sign in</button><button role="tab" type="button" aria-selected={tab === 'signup'} className={tab === 'signup' ? 'selected' : ''} onClick={() => { setTab('signup'); setError('') }}>Create account</button></div>}<form className="pt-form" onSubmit={submit}>{tab === 'signup' && <label>Full name<input required minLength={2} maxLength={160} autoComplete="name" value={name} onChange={event => setName(event.target.value)} /></label>}<label>Work email<input required type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="you@organisation.org" /></label><label>Password<input required type="password" minLength={tab === 'signup' ? 8 : 1} autoComplete={tab === 'signup' ? 'new-password' : 'current-password'} value={password} onChange={event => setPassword(event.target.value)} />{tab === 'signup' && <small>At least 8 characters.</small>}</label>{tab === 'signup' && <label className="pt-check"><input type="checkbox" checked={terms} onChange={event => setTerms(event.target.checked)} /><span>I accept the <a href="/terms" target="_blank" rel="noreferrer">Terms</a> and <a href="/privacy" target="_blank" rel="noreferrer">Privacy Policy</a>.</span></label>}{error && <p className="pt-error" role="alert">{error}</p>}<button className="button button-dark pt-block" disabled={busy}>{busy ? 'Working…' : tab === 'signin' ? 'Sign in' : 'Create account'}</button></form><div className="pt-or"><span>or</span></div><button type="button" className="button button-outline pt-block pt-google" onClick={google}><svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.7z" /><path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z" /><path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1z" /><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z" /></svg>Continue with Google</button>{aside}</section></main>
}

// ---------------------------------------------------------------------------------------------
// Image cropper: square logo, 4:1 banner. Crops on a canvas before upload.
// ---------------------------------------------------------------------------------------------
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
export function ImageCropper({ kind, current, onUpload, disabled = false }: { kind: 'logo' | 'banner'; current: string | null; onUpload: (blob: Blob, filename: string) => Promise<void>; disabled?: boolean }) {
  const [outW, outH] = kind === 'logo' ? [512, 512] : [1600, 400]
  const [minW, minH] = kind === 'logo' ? [160, 160] : [800, 200]
  const canvas = useRef<HTMLCanvasElement>(null); const input = useRef<HTMLInputElement>(null)
  const [image, setImage] = useState<HTMLImageElement | null>(null); const [zoom, setZoom] = useState(1); const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false)
  const drag = useRef<{ x: number; y: number } | null>(null)
  const label = kind === 'logo' ? 'Logo' : 'Banner'
  const geometry = useCallback((img: HTMLImageElement, z: number, off: { x: number; y: number }) => { const scale = Math.max(outW / img.naturalWidth, outH / img.naturalHeight) * z; const dw = img.naturalWidth * scale; const dh = img.naturalHeight * scale; const maxX = (dw - outW) / 2; const maxY = (dh - outH) / 2; const x = Math.max(-maxX, Math.min(maxX, off.x)); const y = Math.max(-maxY, Math.min(maxY, off.y)); return { dw, dh, x, y } }, [outW, outH])
  useEffect(() => { const ctx = canvas.current?.getContext('2d'); if (!ctx || !image) return; const { dw, dh, x, y } = geometry(image, zoom, offset); ctx.clearRect(0, 0, outW, outH); if (kind === 'banner') { ctx.fillStyle = '#f3efe5'; ctx.fillRect(0, 0, outW, outH) } ctx.imageSmoothingQuality = 'high'; ctx.drawImage(image, (outW - dw) / 2 + x, (outH - dh) / 2 + y, dw, dh) }, [image, zoom, offset, geometry, outW, outH, kind])
  const pick = (file: File | undefined) => {
    setError(''); if (!file) return
    if (!IMAGE_TYPES.includes(file.type)) { setError('Use a JPG, PNG or WebP image.'); return }
    if (file.size > 8 * 1024 * 1024) { setError(`That file is ${(file.size / 1048576).toFixed(1)} MB. Use an image under 8 MB.`); return }
    const url = URL.createObjectURL(file); const img = new Image()
    img.onload = () => { URL.revokeObjectURL(url); if (img.naturalWidth < minW || img.naturalHeight < minH) { setError(`That image is ${img.naturalWidth}×${img.naturalHeight}px. ${label}s need at least ${minW}×${minH}px.`); return } setImage(img); setZoom(1); setOffset({ x: 0, y: 0 }) }
    img.onerror = () => { URL.revokeObjectURL(url); setError('That image could not be read. Try another file.') }
    img.src = url
  }
  const scaleFactor = () => { const rect = canvas.current?.getBoundingClientRect(); return rect && rect.width ? outW / rect.width : 1 }
  const onPointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => { drag.current = { x: event.clientX, y: event.clientY }; event.currentTarget.setPointerCapture(event.pointerId) }
  const onPointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => { if (!drag.current || !image) return; const factor = scaleFactor(); const dx = (event.clientX - drag.current.x) * factor; const dy = (event.clientY - drag.current.y) * factor; drag.current = { x: event.clientX, y: event.clientY }; setOffset(current => { const next = { x: current.x + dx, y: current.y + dy }; const g = geometry(image, zoom, next); return { x: g.x, y: g.y } }) }
  const onKey = (event: ReactKeyboardEvent<HTMLCanvasElement>) => { if (!image) return; const step = event.shiftKey ? 60 : 16; const moves: Record<string, [number, number]> = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }; const move = moves[event.key]; if (!move) return; event.preventDefault(); setOffset(current => { const g = geometry(image, zoom, { x: current.x + move[0], y: current.y + move[1] }); return { x: g.x, y: g.y } }) }
  const save = async () => {
    if (!canvas.current) return; setBusy(true); setError('')
    const type = kind === 'logo' ? 'image/png' : 'image/jpeg'
    const blob = await new Promise<Blob | null>(resolve => canvas.current!.toBlob(resolve, type, 0.9))
    if (!blob) { setBusy(false); setError('Could not prepare the image. Try another file.'); return }
    if (blob.size > 5 * 1024 * 1024) { setBusy(false); setError('The cropped image is over 5 MB. Try a simpler image.'); return }
    try { await onUpload(blob, `${kind}.${kind === 'logo' ? 'png' : 'jpg'}`); setImage(null); if (input.current) input.current.value = '' } catch (caught) { setError(errorText(caught, `Could not upload the ${kind}.`)) } finally { setBusy(false) }
  }
  return <div className={`pt-cropper pt-cropper-${kind}`}><div className="pt-cropper-head"><strong>{label}</strong><small>{kind === 'logo' ? 'Square, at least 160×160px' : 'Wide 4:1, at least 800×200px'} · JPG, PNG or WebP, up to 8 MB</small></div>{image ? <><canvas ref={canvas} width={outW} height={outH} className="pt-crop-canvas" tabIndex={0} role="img" aria-label={`${label} crop preview. Drag or use arrow keys to reposition.`} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={() => { drag.current = null }} onPointerCancel={() => { drag.current = null }} onKeyDown={onKey} /><label className="pt-zoom">Zoom<input type="range" min={1} max={3} step={0.01} value={zoom} onChange={event => { const z = Number(event.target.value); setZoom(z); setOffset(current => { const g = geometry(image, z, current); return { x: g.x, y: g.y } }) }} /></label><div className="pt-actions"><button type="button" className="button button-outline button-small" onClick={() => { setImage(null); setError(''); if (input.current) input.current.value = '' }} disabled={busy}>Cancel</button><button type="button" className="button button-dark button-small" onClick={() => void save()} disabled={busy}>{busy ? 'Uploading…' : `Upload ${kind}`}</button></div></> : <div className="pt-cropper-current">{current ? <img src={current} alt={`Current ${kind}`} /> : <span aria-hidden="true">{kind === 'logo' ? 'No logo yet' : 'No banner yet'}</span>}<button type="button" className="button button-outline button-small" disabled={disabled} onClick={() => input.current?.click()}>{current ? `Replace ${kind}` : `Choose ${kind}`}</button></div>}<input ref={input} className="pt-visually-hidden" type="file" accept={IMAGE_TYPES.join(',')} aria-label={`Choose ${kind} image`} tabIndex={-1} onChange={event => pick(event.target.files?.[0])} />{error && <p className="pt-error" role="alert">{error}</p>}</div>
}

// ---------------------------------------------------------------------------------------------
// Viewer drawers (shared with admin)
// ---------------------------------------------------------------------------------------------
const VIEW_SOURCE: Record<string, string> = { line: 'The Line', detail: 'Detail page', share: 'Shared link', reel: 'From a reel' }
export function OpportunityViewersDrawer({ opportunity, onClose }: { opportunity: { id: string; title: string }; onClose: () => void }) {
  const { data, error, loading, reload } = useLoad<OpportunityViewers>(() => orgsApi.opportunityViewers(opportunity.id), [opportunity.id])
  return <Drawer title={opportunity.title} subtitle="Who viewed this opportunity" onClose={onClose}>{loading ? <Loading /> : error ? <ErrorState message={error} onRetry={reload} /> : data && <><div className="pt-kpis pt-kpis-tight"><div><span>Views</span><strong>{fmtNumber(data.total_views)}</strong></div><div><span>Unique viewers</span><strong>{fmtNumber(data.unique_viewers)}</strong></div></div>{data.viewers.length ? <ul className="pt-people">{data.viewers.map(viewer => <li key={viewer.user_id}><span className="pt-avatar" aria-hidden="true">{(viewer.full_name || '?').charAt(0).toUpperCase()}</span><div><strong>{viewer.full_name || 'Runner'}</strong>{viewer.email && <small>{viewer.email}</small>}<small>{viewer.views} {viewer.views === 1 ? 'view' : 'views'} · last {fmtDate(viewer.last_seen, true)}{viewer.sources.length ? ` · ${viewer.sources.map(source => VIEW_SOURCE[source] ?? source).join(', ')}` : ''}</small></div></li>)}</ul> : <EmptyState title="No viewers yet" body="Signed-in Runners who open this opportunity will appear here." />}</>}</Drawer>
}
export function ReelViewersDrawer({ reel, onClose }: { reel: { id: string; title: string }; onClose: () => void }) {
  const { data, error, loading, reload } = useLoad<ReelViewers>(() => orgsApi.reelViewers(reel.id), [reel.id])
  return <Drawer title={reel.title} subtitle="Who watched this reel" onClose={onClose}>{loading ? <Loading /> : error ? <ErrorState message={error} onRetry={reload} /> : data && <><div className="pt-kpis pt-kpis-tight"><div><span>Views</span><strong>{fmtNumber(data.views)}</strong></div><div><span>Unique viewers</span><strong>{fmtNumber(data.unique_viewers)}</strong></div><div><span>Watch time</span><strong>{fmtDuration(data.total_watch_seconds)}</strong></div><div><span>Average watch</span><strong>{fmtDuration(data.avg_watch_seconds)}</strong></div><div><span>Completion</span><strong>{fmtPercent(data.completion_rate)}</strong></div><div><span>Watching now</span><strong>{fmtNumber(data.watchers_now)}</strong></div></div>{data.viewers.length ? <ul className="pt-people">{data.viewers.map((viewer, index) => <li key={viewer.user_id ?? `anon-${index}`}><span className="pt-avatar" aria-hidden="true">{viewer.full_name ? viewer.full_name.charAt(0).toUpperCase() : '·'}</span><div><strong>{viewer.full_name || 'Signed-out viewer'}</strong><small>{fmtDuration(viewer.seconds_watched)} watched{viewer.completed ? ' · finished' : ''}{viewer.last_seen ? ` · ${fmtDate(viewer.last_seen, true)}` : ''}</small></div></li>)}</ul> : <EmptyState title="No viewers yet" body="Views appear here once Runners play this reel." />}</>}</Drawer>
}

// ---------------------------------------------------------------------------------------------
// Profile form and evidence panel (used by the wizard and the dashboard)
// ---------------------------------------------------------------------------------------------
const SOCIALS: Array<[OrgSocialKey, string, string]> = [['linkedin', 'LinkedIn', 'https://linkedin.com/company/…'], ['x', 'X (Twitter)', 'https://x.com/…'], ['instagram', 'Instagram', 'https://instagram.com/…'], ['facebook', 'Facebook', 'https://facebook.com/…'], ['youtube', 'YouTube', 'https://youtube.com/@…']]
const cleanUrl = (value: string) => { const trimmed = value.trim(); if (!trimmed) return ''; return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}` }

function ProfileForm({ org, onSaved, basics = true, readOnly = false, submitLabel = 'Save profile', secondary }: { org: Org; onSaved: (org: Org, message: string) => void; basics?: boolean; readOnly?: boolean; submitLabel?: string; secondary?: ReactNode }) {
  const [form, setForm] = useState(() => ({ name: org.name, organisation_type: org.organisation_type, website: org.website ?? '', description: org.description ?? '', country: org.country ?? 'Nigeria', contact_email: org.contact_email ?? '', socials: { ...org.socials } as Record<string, string> }))
  const [busy, setBusy] = useState(false); const [error, setError] = useState('')
  const set = (patch: Partial<typeof form>) => setForm(current => ({ ...current, ...patch }))
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setError('')
    const socials = Object.fromEntries(Object.entries(form.socials).map(([key, value]) => [key, cleanUrl(value ?? '')]).filter(([, value]) => value))
    try { const saved = await orgsApi.update(org.id, { ...(basics ? { name: form.name.trim(), organisation_type: form.organisation_type, website: cleanUrl(form.website) || null } : {}), description: form.description.trim() || null, country: form.country.trim() || null, contact_email: form.contact_email.trim() || null, socials }); onSaved({ ...org, ...saved, role: saved.role ?? org.role }, 'Profile saved.') } catch (caught) { setError(errorText(caught, 'Could not save the profile.')) } finally { setBusy(false) }
  }
  const uploadLogo = async (blob: Blob, filename: string) => { const saved = await orgsApi.uploadLogo(org.id, blob, filename); onSaved({ ...org, ...saved, role: saved.role ?? org.role }, 'Logo updated.') }
  const uploadBanner = async (blob: Blob, filename: string) => { const saved = await orgsApi.uploadBanner(org.id, blob, filename); onSaved({ ...org, ...saved, role: saved.role ?? org.role }, 'Banner updated.') }
  return <div className="pt-profile"><div className="pt-media-grid"><ImageCropper kind="logo" current={org.logo_url} onUpload={uploadLogo} disabled={readOnly} /><ImageCropper kind="banner" current={org.banner_url} onUpload={uploadBanner} disabled={readOnly} /></div><form className="pt-form" onSubmit={submit}><fieldset disabled={readOnly || busy}>{basics && <div className="pt-grid-2"><label>Organisation name<input required minLength={2} maxLength={180} value={form.name} onChange={event => set({ name: event.target.value })} /></label><label>Type<select value={form.organisation_type} onChange={event => set({ organisation_type: event.target.value })}>{ORG_TYPES.map(([value, text]) => <option key={value} value={value}>{text}</option>)}{!ORG_TYPES.some(([value]) => value === form.organisation_type) && <option value={form.organisation_type}>{orgTypeLabel(form.organisation_type)}</option>}</select></label><label className="pt-span-2">Website<input type="url" inputMode="url" placeholder="https://" value={form.website} onChange={event => set({ website: event.target.value })} onBlur={event => set({ website: cleanUrl(event.target.value) })} /></label></div>}<label>About<textarea rows={5} maxLength={2000} value={form.description} onChange={event => set({ description: event.target.value })} placeholder="What your organisation does and who your opportunities are for." /><small>{form.description.length}/2000</small></label><div className="pt-grid-2"><label>Country<input maxLength={120} value={form.country} onChange={event => set({ country: event.target.value })} /></label><label>Contact email<input type="email" value={form.contact_email} onChange={event => set({ contact_email: event.target.value })} placeholder="opportunities@organisation.org" /></label></div><fieldset className="pt-socials"><legend>Social links</legend><div className="pt-grid-2">{SOCIALS.map(([key, text, placeholder]) => <label key={key}>{text}<input type="url" inputMode="url" placeholder={placeholder} value={form.socials[key] ?? ''} onChange={event => set({ socials: { ...form.socials, [key]: event.target.value } })} onBlur={event => set({ socials: { ...form.socials, [key]: cleanUrl(event.target.value) } })} /></label>)}</div></fieldset></fieldset>{error && <p className="pt-error" role="alert">{error}</p>}{!readOnly && <div className="pt-actions">{secondary}<button className="button button-dark" disabled={busy}>{busy ? 'Saving…' : submitLabel}</button></div>}</form></div>
}

function EvidencePanel({ org, canEdit, onAdded }: { org: Org; canEdit: boolean; onAdded?: (message: string) => void }) {
  const { data, setData, error, loading, reload } = useLoad<OrgEvidence[]>(() => orgsApi.evidence(org.id), [org.id])
  const [type, setType] = useState<EvidenceType>('cac'); const [reference, setReference] = useState('')
  const [busy, setBusy] = useState(false); const [formError, setFormError] = useState('')
  const hint = EVIDENCE_TYPES.find(([key]) => key === type)?.[2]
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setFormError('')
    const value = reference.trim()
    if (value.length < 3) { setFormError('Add a link or reference of at least 3 characters.'); return }
    setBusy(true)
    try { const created = await orgsApi.addEvidence(org.id, { evidence_type: type, reference: value }); setData(current => [{ id: created.id, status: created.status ?? 'pending', evidence_type: type, reference: value, created_at: new Date().toISOString() }, ...(current ?? [])]); setReference(''); onAdded?.('Evidence added. The Twual team will review it.') } catch (caught) { setFormError(errorText(caught, 'Could not add this evidence.')) } finally { setBusy(false) }
  }
  return <div className="pt-evidence"><div className="pt-accepted"><h3>What we accept</h3><ul><li><strong>An official domain email.</strong> If you or a teammate signed in with an address on your organisation's website domain, we check that automatically.</li><li><strong>A registration certificate.</strong> A CAC number or equivalent, or a link to the certificate stored somewhere we can open.</li><li><strong>An official page linking to Twual.</strong> A page on your website that mentions or links to your Twual profile.</li></ul></div>{canEdit && <form className="pt-form pt-evidence-form" onSubmit={submit}><div className="pt-grid-2"><label>Evidence type<select value={type} onChange={event => setType(event.target.value as EvidenceType)}>{EVIDENCE_TYPES.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></label><label>Link or reference<input required minLength={3} value={reference} maxLength={800} onChange={event => setReference(event.target.value)} placeholder={type === 'cac' ? 'RC 1234567' : 'https://'} /></label></div>{hint && <small className="pt-hint">{hint}</small>}{formError && <p className="pt-error" role="alert">{formError}</p>}<div className="pt-actions"><button className="button button-dark" disabled={busy}>{busy ? 'Adding…' : 'Add evidence'}</button></div></form>}<div className="pt-evidence-list"><h3>Submitted evidence</h3>{loading ? <Loading /> : error ? <ErrorState message={error} onRetry={reload} /> : data?.length ? <ul>{data.map(item => <li key={item.id}><div><strong>{evidenceLabel(item.evidence_type)}</strong>{/^https?:\/\//.test(item.reference) ? <a href={item.reference} target="_blank" rel="noreferrer noopener">{item.reference}</a> : <span>{item.reference}</span>}{item.created_at && <small>Added {fmtDate(item.created_at)}</small>}</div><StatusChip status={item.status || 'pending'} /></li>)}</ul> : <p className="pt-muted">Nothing submitted yet.</p>}</div></div>
}

// ---------------------------------------------------------------------------------------------
// Onboarding wizard
// ---------------------------------------------------------------------------------------------
const STEPS = ['Basics', 'Profile', 'Evidence', 'Done']
function OnboardWizard() {
  const params = new URLSearchParams(window.location.search)
  const [step, setStepState] = useState(() => Math.min(3, Math.max(0, Number(params.get('step') ?? 0) || 0)))
  const [orgId] = useState(() => params.get('org'))
  const [org, setOrg] = useState<Org | null>(null); const [loadingOrg, setLoadingOrg] = useState(Boolean(orgId))
  const [basics, setBasics] = useState({ name: '', organisation_type: 'university', website: '' })
  const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [needsVerify, setNeedsVerify] = useState(false); const [notice, setNotice] = useState('')
  const setStep = (next: number, id = org?.id) => { setStepState(next); const search = new URLSearchParams(); if (id) search.set('org', id); if (next) search.set('step', String(next)); window.history.replaceState(null, '', `/partners/onboard${search.toString() ? `?${search}` : ''}`); window.scrollTo(0, 0) }
  useEffect(() => { if (!orgId) return; orgsApi.get(orgId).then(setOrg).catch(() => { setStepState(0) }).finally(() => setLoadingOrg(false)) }, [orgId])
  const create = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setError(''); setNeedsVerify(false)
    try { const created = await orgsApi.create({ name: basics.name.trim(), organisation_type: basics.organisation_type, website: cleanUrl(basics.website) || undefined }); const full = await orgsApi.get(created.id).catch(() => created); setOrg({ ...full, role: full.role ?? 'owner' }); window.localStorage.setItem(ORG_KEY, created.id); setStep(1, created.id) } catch (caught) { if (caught instanceof ApiError && caught.status === 403) setNeedsVerify(true); else setError(errorText(caught, 'Could not create the organisation.')) } finally { setBusy(false) }
  }
  return <main className="pt-onboard"><header className="pt-onboard-top"><a className="wordmark" href="/" aria-label="Twual home"><Mark /> twual</a><a className="pt-link" href="/partners/dashboard">Go to dashboard</a></header><section className="pt-onboard-card"><ol className="pt-steps" aria-label="Setup progress">{STEPS.map((label, index) => <li key={label} className={index === step ? 'current' : index < step ? 'done' : ''} aria-current={index === step ? 'step' : undefined}><span>{index < step ? '✓' : index + 1}</span>{label}</li>)}</ol>
    {loadingOrg ? <Loading /> : step === 0 || !org ? <><h1>Set up your organisation</h1><p className="pt-lede">Runners see this name on every opportunity and reel you post.</p><form className="pt-form" onSubmit={create}><label>Organisation name<input required minLength={2} maxLength={180} value={basics.name} onChange={event => setBasics({ ...basics, name: event.target.value })} placeholder="e.g. University of Lagos" autoFocus /></label><fieldset className="pt-type-picker"><legend>Type</legend><div>{ORG_TYPES.map(([value, text]) => <label key={value} className={basics.organisation_type === value ? 'selected' : ''}><input type="radio" name="org-type" value={value} checked={basics.organisation_type === value} onChange={() => setBasics({ ...basics, organisation_type: value })} />{text}</label>)}</div></fieldset><label>Website<input type="url" inputMode="url" placeholder="https://" value={basics.website} onChange={event => setBasics({ ...basics, website: event.target.value })} onBlur={event => setBasics({ ...basics, website: cleanUrl(event.target.value) })} /><small>Use your official site. It helps us verify you faster.</small></label>{needsVerify && <div className="pt-callout pt-callout-warn" role="alert"><strong>Verify your email first</strong><p>We sent a verification link when you created your account. Open it, then come back and select Continue again.</p></div>}{error && <p className="pt-error" role="alert">{error}</p>}<div className="pt-actions"><button className="button button-dark" disabled={busy}>{busy ? 'Creating…' : 'Continue'}</button></div></form></>
      : step === 1 ? <><h1>Build your profile</h1><p className="pt-lede">This is your public page at <strong>twual.com/orgs/{org.slug ?? 'your-name'}</strong>. You can change it any time.</p>{notice && <p className="pt-notice" role="status">{notice}</p>}<ProfileForm org={org} basics={false} onSaved={(saved, message) => { setOrg(saved); setNotice(message); if (message === 'Profile saved.') setStep(2) }} submitLabel="Save and continue" secondary={<button type="button" className="button button-outline" onClick={() => setStep(2)}>Skip for now</button>} /></>
        : step === 2 ? <><h1>Show us you're official</h1><p className="pt-lede">The Twual team reviews this before your organisation is verified. Verified organisations publish straight to The Line.</p>{notice && <p className="pt-notice" role="status">{notice}</p>}<EvidencePanel org={org} canEdit onAdded={setNotice} /><div className="pt-actions pt-actions-end"><button type="button" className="button button-outline" onClick={() => setStep(1)}>Back</button><button type="button" className="button button-dark" onClick={() => setStep(3)}>Finish</button></div></>
          : <div className="pt-done"><span className="pt-done-mark" aria-hidden="true">✓</span><h1>Pending verification</h1><p className="pt-lede">{org.name} is set up. Here is what happens next.</p><ol className="pt-next"><li><strong>We review your evidence.</strong> Usually within two working days. We email you either way.</li><li><strong>Draft while you wait.</strong> Opportunities and reels you post now wait for review before Runners see them.</li><li><strong>Once verified, you publish instantly.</strong> Everything you post goes live with a Verified Source badge.</li></ol><div className="pt-actions"><a className="button button-dark" href="/partners/dashboard">Open your dashboard</a>{org.slug && <a className="button button-outline" href={`/orgs/${org.slug}`}>View public profile</a>}</div></div>}
  </section></main>
}

// ---------------------------------------------------------------------------------------------
// Invitation acceptance
// ---------------------------------------------------------------------------------------------
const accepting = new Map<string, Promise<{ status: string; organisation_id: string }>>()
const inviteParams = () => { const params = new URLSearchParams(window.location.search); return { invitation: params.get('invitation') ?? '', token: params.get('token') ?? '' } }
function useInvitationPreview() {
  const { invitation, token } = inviteParams()
  const [preview, setPreview] = useState<InvitationPreview | null>(null); const [missing, setMissing] = useState(false)
  useEffect(() => { if (!invitation || !token) return; orgsApi.previewInvitation(invitation, token).then(setPreview).catch(caught => { if (caught instanceof ApiError && caught.status === 404) setMissing(true) }) }, [invitation, token])
  return { invitation, token, preview, missing }
}
const inviteProblem = (status: string | undefined) => status === 'expired' ? 'This invitation has expired. Ask your team to send a new one.' : status === 'revoked' ? 'This invitation was withdrawn. Ask your team for a new one.' : status === 'accepted' ? 'This invitation was already used. Open your dashboard to continue.' : ''

function AcceptSignedOut() {
  const { invitation, token, preview, missing } = useInvitationPreview()
  const problem = missing ? 'This invitation link is not valid. Open the link from your email again, or ask your team for a new invitation.' : inviteProblem(preview?.status)
  const orgName = preview?.organisation?.name
  return <PortalAuth title={orgName ? `Join ${orgName} on Twual` : 'Join your team on Twual'} intro={preview ? `This invitation is for ${preview.email} as ${article(preview.role)} ${preview.role}. Sign in or create an account with that email address.` : "Sign in or create an account with the email address the invitation was sent to. You'll join the organisation straight after."} redirect={`/partners/accept?invitation=${encodeURIComponent(invitation)}&token=${encodeURIComponent(token)}`} initialTab="signup" aside={problem ? <p className="pt-error" role="alert" style={{ marginTop: 18 }}>{problem}</p> : undefined} />
}

function AcceptInvitation() {
  const { invitation, token, preview } = useInvitationPreview()
  const [error, setError] = useState('')
  useEffect(() => {
    if (!invitation || !token) return
    let live = true
    if (!accepting.has(invitation)) accepting.set(invitation, orgsApi.acceptInvitation(invitation, token))
    accepting.get(invitation)!.then(result => { if (!live) return; window.localStorage.setItem(ORG_KEY, result.organisation_id); navigate('/partners/dashboard?joined=1', true) }).catch(caught => { accepting.delete(invitation); if (live) setError(errorText(caught, 'This invitation could not be accepted.')) })
    return () => { live = false }
  }, [invitation, token])
  if (!invitation || !token) return <main className="pt-onboard"><section className="pt-onboard-card"><ErrorState message="This invitation link is incomplete. Open the link from your email again, or ask your team for a new invitation." /><div className="pt-actions"><a className="button button-outline" href="/partners/dashboard">Go to dashboard</a></div></section></main>
  return <main className="pt-onboard"><header className="pt-onboard-top"><a className="wordmark" href="/" aria-label="Twual home"><Mark /> twual</a></header><section className="pt-onboard-card">{error ? <><h1>Invitation not accepted</h1><p className="pt-lede">{inviteProblem(preview?.status) || error}</p><p className="pt-muted">{preview ? `This invitation is for ${preview.email}. ` : 'Invitations work only for the email address they were sent to. '}If you're signed in with a different account, sign out and sign in with the invited email.</p><div className="pt-actions"><button className="button button-outline" onClick={() => session.clear()}>Sign out</button><a className="button button-dark" href="/partners/dashboard">Go to dashboard</a></div></> : <Loading label={preview?.organisation ? `Joining ${preview.organisation.name}` : 'Joining your team'} />}</section></main>
}

// ---------------------------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------------------------
type Tab = 'overview' | 'opportunities' | 'reels' | 'profile' | 'team' | 'verification'
const TABS: Array<[Tab, string]> = [['overview', 'Overview'], ['opportunities', 'Opportunities'], ['reels', 'Reels'], ['profile', 'Profile'], ['team', 'Team'], ['verification', 'Verification']]
const can = (role: MemberRole | undefined, allowed: MemberRole[]) => Boolean(role && allowed.includes(role))
type Notify = (message: string, tone?: 'good' | 'bad') => void

function Dashboard() {
  const [orgs, setOrgs] = useState<Org[] | null>(null); const [loadError, setLoadError] = useState(''); const [tick, setTick] = useState(0)
  const [orgId, setOrgId] = useState(() => window.localStorage.getItem(ORG_KEY) ?? '')
  const [org, setOrg] = useState<Org | null>(null); const [orgError, setOrgError] = useState('')
  const [me, setMe] = useState<MeResponse | null>(null)
  const [tab, setTabState] = useState<Tab>(() => { const value = new URLSearchParams(window.location.search).get('tab') as Tab | null; return value && TABS.some(([key]) => key === value) ? value : 'overview' })
  const [toast, setToast] = useState<{ message: string; tone: 'good' | 'bad' } | null>(() => new URLSearchParams(window.location.search).get('joined') ? { message: 'You joined the team.', tone: 'good' } : null)
  const notify: Notify = useCallback((message, tone = 'good') => setToast({ message, tone }), [])
  useEffect(() => { if (!toast) return; const timer = window.setTimeout(() => setToast(null), 6000); return () => window.clearTimeout(timer) }, [toast])
  useEffect(() => { twualApi.getProfile('').then(setMe).catch(() => undefined) }, [])
  useEffect(() => { let live = true; setLoadError(''); orgsApi.mine().then(list => { if (!live) return; setOrgs(list); if (list.length && !list.some(item => item.id === orgId)) setOrgId(list[0].id) }).catch(caught => { if (live) setLoadError(errorText(caught, 'Could not load your organisations.')) }); return () => { live = false } }, [tick]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!orgId || !orgs?.length) return; let live = true; window.localStorage.setItem(ORG_KEY, orgId); setOrg(null); setOrgError(''); const membership = orgs.find(item => item.id === orgId); orgsApi.get(orgId).then(detail => { if (live) setOrg({ ...membership, ...detail, socials: detail.socials ?? {}, role: detail.role ?? membership?.role }) }).catch(caught => { if (live) setOrgError(errorText(caught, 'Could not load this organisation.')) }); return () => { live = false } }, [orgId, orgs])
  const setTab = (next: Tab) => { setTabState(next); const search = new URLSearchParams(window.location.search); search.delete('joined'); if (next === 'overview') search.delete('tab'); else search.set('tab', next); window.history.replaceState(null, '', `/partners/dashboard${search.toString() ? `?${search}` : ''}`) }
  const role = org?.role
  const visibleTabs = TABS.filter(([key]) => key !== 'team' || can(role, ['owner', 'admin']))
  const signOut = () => { window.localStorage.removeItem(ORG_KEY); session.clear() }
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({})
  const onTabKey = (event: ReactKeyboardEvent) => { const index = visibleTabs.findIndex(([key]) => key === tab); const delta = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0; if (!delta) return; event.preventDefault(); const next = visibleTabs[(index + delta + visibleTabs.length) % visibleTabs.length][0]; setTab(next); tabRefs.current[next]?.focus() }

  if (loadError) return <main className="pt-onboard"><section className="pt-onboard-card"><ErrorState message={loadError} onRetry={() => setTick(value => value + 1)} /></section></main>
  if (!orgs) return <main className="pt-onboard"><section className="pt-onboard-card"><Loading label="Opening your workspace" /></section></main>
  if (!orgs.length) return <main className="pt-onboard"><header className="pt-onboard-top"><a className="wordmark" href="/" aria-label="Twual home"><Mark /> twual</a><button className="pt-link" onClick={signOut}>Sign out</button></header><section className="pt-onboard-card"><h1>No organisation yet</h1><p className="pt-lede">Set up your organisation to post opportunities and reels. If a colleague already did, ask them to invite you from their Team tab.</p><div className="pt-actions"><a className="button button-dark" href="/partners/onboard">Set up your organisation</a></div></section></main>

  return <main className="pt-shell">
    <aside className="pt-side"><a className="wordmark" href="/" aria-label="Twual home"><Mark /> twual</a>{orgs.length > 1 ? <label className="pt-switcher"><span className="pt-visually-hidden">Organisation</span><select value={orgId} onChange={event => { setOrgId(event.target.value); setTab('overview') }}>{orgs.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label> : <p className="pt-side-org">{orgs[0].name}</p>}<nav className="pt-side-links" aria-label="Workspace links">{org?.slug && <a href={`/orgs/${org.slug}`}>Public profile</a>}<a href="/partners/onboard">Add another organisation</a><a href="/contact">Help</a></nav><div className="pt-side-user">{me && <small>{me.full_name || me.email}</small>}<button className="pt-link" onClick={signOut}>Sign out</button></div></aside>
    <section className="pt-main">
      <div className="pt-toast-region" aria-live="polite">{toast && <p className={`pt-toast pt-toast-${toast.tone}`}>{toast.message}<button aria-label="Dismiss" onClick={() => setToast(null)}>×</button></p>}</div>
      {orgError ? <ErrorState message={orgError} onRetry={() => setTick(value => value + 1)} /> : !org ? <Loading label="Loading organisation" /> : <>
        <header className="pt-masthead"><div className="pt-banner" style={org.banner_url ? { backgroundImage: `url("${org.banner_url}")` } : undefined} /><div className="pt-masthead-row"><div className="pt-logo">{org.logo_url ? <img src={org.logo_url} alt="" /> : <span>{org.name.charAt(0)}</span>}</div><div className="pt-masthead-copy"><h1>{org.name}</h1><p>{orgTypeLabel(org.organisation_type)}{org.country ? ` · ${org.country}` : ''}{role ? ` · You are ${article(role)} ${role}` : ''}</p></div>{org.slug && <a className="button button-outline button-small pt-masthead-link" href={`/orgs/${org.slug}`}>View public profile</a>}</div></header>
        <StatusBanner org={org} onVerify={() => setTab('verification')} />
        <div className="pt-tabs" role="tablist" aria-label="Organisation workspace" onKeyDown={onTabKey}>{visibleTabs.map(([key, label]) => <button key={key} ref={element => { tabRefs.current[key] = element }} role="tab" id={`tab-${key}`} aria-controls={`panel-${key}`} aria-selected={tab === key} tabIndex={tab === key ? 0 : -1} className={tab === key ? 'selected' : ''} onClick={() => setTab(key)}>{label}</button>)}</div>
        <div className="pt-panel" role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
          {tab === 'overview' && <OverviewTab org={org} />}
          {tab === 'opportunities' && <OpportunitiesTab org={org} notify={notify} />}
          {tab === 'reels' && <ReelsTab org={org} notify={notify} />}
          {tab === 'profile' && <><ProfileForm key={org.id} org={org} readOnly={!can(role, ['owner', 'admin'])} onSaved={(saved, message) => { setOrg(saved); setOrgs(current => current?.map(item => item.id === saved.id ? { ...item, name: saved.name } : item) ?? current); notify(message) }} />{!can(role, ['owner', 'admin']) && <p className="pt-muted">Only owners and admins can edit the profile.</p>}</>}
          {tab === 'team' && can(role, ['owner', 'admin']) && <TeamTab org={org} me={me} notify={notify} />}
          {tab === 'verification' && <><VerificationSummary org={org} /><EvidencePanel org={org} canEdit={can(role, ['owner', 'admin'])} onAdded={message => notify(message)} /></>}
        </div>
      </>}
      <footer className="pt-footer"><span>© {new Date().getFullYear()} Twual</span><span><a href="/privacy">Privacy</a> · <a href="/trust">Trust</a> · <a href="/contact">Contact</a></span></footer>
    </section>
  </main>
}

function StatusBanner({ org, onVerify }: { org: Org; onVerify: () => void }) {
  if (org.status === 'suspended') return <div className="pt-status pt-status-suspended" role="status"><strong>Suspended</strong><p>{orgReason(org) ? `Reason: ${orgReason(org)}. ` : ''}Your opportunities and reels are hidden from Runners. Write to <a href="mailto:sources@twual.com">sources@twual.com</a> to resolve this.</p></div>
  if (org.status === 'rejected') return <div className="pt-status pt-status-suspended" role="status"><strong>Not approved</strong><p>We could not verify this organisation. The reason is in the email we sent the owners. Add stronger evidence and write to <a href="mailto:sources@twual.com">sources@twual.com</a> to ask for another review.</p><button className="button button-dark button-small" onClick={onVerify}>Add evidence</button></div>
  if (org.verified) return <div className="pt-status pt-status-verified" role="status"><VerifiedSeal /><p>Everything you post publishes straight to The Line.{org.verified_at ? ` Verified ${fmtDate(org.verified_at)}.` : ''}</p></div>
  return <div className="pt-status pt-status-pending" role="status"><strong>Pending verification</strong><p>{orgReason(org) ? `Last review: ${orgReason(org)}. ` : ''}Until you're verified, posts wait for review before Runners see them.</p><button className="button button-dark button-small" onClick={onVerify}>Add evidence</button></div>
}

function VerificationSummary({ org }: { org: Org }) {
  return <div className="pt-verify-summary"><div><span className="pt-eyebrow">Status</span><strong>{org.status === 'suspended' ? 'Suspended' : org.status === 'rejected' ? 'Not approved' : org.verified ? 'Verified' : 'Pending'}</strong></div><div><span className="pt-eyebrow">Tier</span><strong>{org.verification_tier.replaceAll('_', ' ')}</strong></div><div><span className="pt-eyebrow">Publishing</span><strong>{org.status === 'suspended' ? 'Hidden' : org.verified ? 'Instant' : 'After review'}</strong></div></div>
}

// --- Overview -----------------------------------------------------------------------------------
const viewsOf = (row: Record<string, number> | undefined) => row ? (row.view ?? 0) + (row.qualified_view ?? 0) : 0
function OverviewTab({ org }: { org: Org }) {
  const allowed = can(org.role, ['owner', 'admin', 'analyst'])
  const { data, error, loading, reload } = useLoad<[SourceAnalytics, SourceReelAnalytics | null, OrgOpportunity[]]>(async () => allowed ? Promise.all([orgsApi.analytics(org.id), orgsApi.reelAnalytics(org.id).catch(() => null), orgsApi.opportunities(org.id)]) : Promise.all([Promise.resolve({ organisation_id: org.id, totals: {}, by_opportunity: {} }), Promise.resolve(null), orgsApi.opportunities(org.id)]), [org.id, allowed])
  if (loading) return <Loading label="Loading analytics" />
  if (error) return <ErrorState message={error} onRetry={reload} />
  if (!data) return null
  const [analytics, reels, posts] = data
  const t = analytics.totals
  const live = posts.filter(post => post.status === 'published').length
  const review = posts.filter(post => post.status === 'pending_review').length
  const top = posts.map(post => ({ post, stats: analytics.by_opportunity[post.id] ?? {} })).sort((a, b) => viewsOf(b.stats) - viewsOf(a.stats)).slice(0, 8)
  return <div className="pt-overview">
    <div className="pt-kpis">{[['Views', fmtNumber(viewsOf(t)), 'Opportunity views'], ['Unique viewers', analytics.unique_viewers === undefined ? '—' : fmtNumber(analytics.unique_viewers), analytics.unique_viewers === undefined ? 'See each post’s viewers' : 'Distinct Runners'], ['Locks', fmtNumber(t.lock ?? 0), 'Saved to a Locker'], ['Applications', fmtNumber(t.move ?? 0), 'Moves recorded'], ['Shares', fmtNumber(t.share ?? 0), 'Links shared'], ['Reel watch time', reels ? fmtDuration(reels.totals.total_watch_seconds) : '—', reels ? `${fmtNumber(reels.totals.views)} reel views` : 'No reels yet']].map(([label, value, note]) => <div key={label}><span>{label}</span><strong>{value}</strong><small>{note}</small></div>)}</div>
    {!allowed && <p className="pt-callout">Analytics are visible to owners, admins and analysts.</p>}
    <div className="pt-split"><section className="pt-card"><h2>Posts</h2><dl className="pt-dl"><div><dt>Live</dt><dd>{live}</dd></div><div><dt>In review</dt><dd>{review}</dd></div><div><dt>Drafts</dt><dd>{posts.filter(post => post.status === 'draft').length}</dd></div><div><dt>Paused or expired</dt><dd>{posts.filter(post => ['paused', 'expired'].includes(post.status)).length}</dd></div></dl></section>
      <section className="pt-card"><h2>Reels</h2>{reels ? <dl className="pt-dl"><div><dt>Reels</dt><dd>{reels.totals.reels}</dd></div><div><dt>Views</dt><dd>{fmtNumber(reels.totals.views)}</dd></div><div><dt>Watching now</dt><dd>{fmtNumber(reels.totals.watchers_now)}</dd></div><div><dt>Average completion</dt><dd>{reels.reels.length ? fmtPercent(reels.reels.reduce((sum, item) => sum + (item.completion_rate > 1 ? item.completion_rate / 100 : item.completion_rate), 0) / reels.reels.length) : '—'}</dd></div></dl> : <p className="pt-muted">Reel analytics appear once you post a reel.</p>}</section></div>
    {allowed && <section className="pt-section"><h2>Top opportunities</h2>{top.length ? <table className="pt-table"><thead><tr><th scope="col">Opportunity</th><th scope="col">Status</th><th scope="col">Views</th><th scope="col">Locks</th><th scope="col">Applications</th><th scope="col">Shares</th></tr></thead><tbody>{top.map(({ post, stats }) => <tr key={post.id}><td data-label="Opportunity"><strong>{post.title}</strong></td><td data-label="Status"><StatusChip status={post.status} /></td><td data-label="Views">{fmtNumber(viewsOf(stats))}</td><td data-label="Locks">{fmtNumber(stats.lock ?? 0)}</td><td data-label="Applications">{fmtNumber(stats.move ?? 0)}</td><td data-label="Shares">{fmtNumber(stats.share ?? 0)}</td></tr>)}</tbody></table> : <EmptyState title="Nothing to measure yet" body="Post your first opportunity and numbers will appear here as Runners find it." />}</section>}
  </div>
}

// --- Opportunities ------------------------------------------------------------------------------
const emptyForm = { title: '', summary: '', category: '', location: 'Nigeria', application_url: '', source_url: '', deadline: '', benefits: '', eligibility: '' }
function OpportunityForm({ org, existing, categories, onClose, onSaved }: { org: Org; existing: OrgOpportunity | null; categories: TaxonomyCategory[]; onClose: () => void; onSaved: (item: OrgOpportunity, message: string) => void }) {
  const [form, setForm] = useState(() => existing ? { title: existing.title, summary: existing.summary, category: existing.category, location: existing.location, application_url: existing.application_url, source_url: existing.source_url, deadline: toDateInput(existing.deadline), benefits: existing.benefits.join('\n'), eligibility: typeof existing.eligibility?.description === 'string' ? existing.eligibility.description : '' } : { ...emptyForm, category: categories[0]?.label ?? '', source_url: org.website ?? '' })
  const [busy, setBusy] = useState(false); const [error, setError] = useState('')
  const set = (patch: Partial<typeof form>) => setForm(current => ({ ...current, ...patch }))
  const today = toDateInput(new Date().toISOString())
  const save = async (event: FormEvent, submitAfter: boolean) => {
    event.preventDefault(); setBusy(true); setError('')
    const body: OpportunityInput = { title: form.title.trim(), summary: form.summary.trim(), category: form.category, location: form.location.trim(), application_url: cleanUrl(form.application_url), source_url: cleanUrl(form.source_url), deadline: fromDateInput(form.deadline), benefits: form.benefits.split(/\n|,/).map(value => value.trim()).filter(Boolean), eligibility: form.eligibility.trim() ? { ...(existing?.eligibility ?? {}), description: form.eligibility.trim() } : {} }
    try {
      let item = existing ? await orgsApi.updateOpportunity(org.id, existing.id, body) : await orgsApi.createOpportunity(org.id, body)
      if (submitAfter) { item = await orgsApi.submitOpportunity(org.id, item.id); onSaved(item, item.status === 'published' ? 'Published to The Line.' : 'Sent for review. We will email you when it is decided.') } else onSaved(item, 'Draft saved.')
    } catch (caught) { setError(errorText(caught, 'Could not save this opportunity.')) } finally { setBusy(false) }
  }
  const categoryOptions = categories.some(item => item.label === form.category) || !form.category ? categories : [{ slug: form.category, label: form.category }, ...categories]
  return <Drawer title={existing ? 'Edit opportunity' : 'New opportunity'} subtitle={org.name} onClose={onClose}><form className="pt-form" onSubmit={event => void save(event, false)}><fieldset disabled={busy}><label>Title<input required minLength={5} maxLength={240} value={form.title} onChange={event => set({ title: event.target.value })} placeholder="e.g. 2027 Graduate Fellowship" /></label><label>Summary<textarea required minLength={20} rows={4} value={form.summary} onChange={event => set({ summary: event.target.value })} placeholder="What it is, who it is for and what it offers, in two or three sentences." /><small>{form.summary.length < 20 ? `${20 - form.summary.length} more characters needed` : `${form.summary.length} characters`}</small></label><div className="pt-grid-2"><label>Category<select required value={form.category} onChange={event => set({ category: event.target.value })}>{categoryOptions.map(item => <option key={item.slug} value={item.label}>{item.label}</option>)}</select></label><label>Deadline<input type="date" min={existing ? undefined : today} value={form.deadline} onChange={event => set({ deadline: event.target.value })} /><small>Leave empty for rolling applications.</small></label></div><label>Location<input required maxLength={160} value={form.location} onChange={event => set({ location: event.target.value })} placeholder="Nigeria, Remote, or a city" /></label><label>Application link<input required type="url" inputMode="url" value={form.application_url} onChange={event => set({ application_url: event.target.value })} onBlur={event => set({ application_url: cleanUrl(event.target.value) })} placeholder="https://" /><small>Where Runners apply. Use the official page.</small></label><label>Source page<input required type="url" inputMode="url" value={form.source_url} onChange={event => set({ source_url: event.target.value })} onBlur={event => set({ source_url: cleanUrl(event.target.value) })} placeholder="https://" /><small>The official announcement, so reviewers can check the details.</small></label><label>Benefits<textarea rows={3} value={form.benefits} onChange={event => set({ benefits: event.target.value })} placeholder={'One per line, e.g.\nFull tuition\nMonthly stipend'} /></label><label>Who is eligible<textarea rows={3} value={form.eligibility} onChange={event => set({ eligibility: event.target.value })} placeholder="Age, nationality, education level and any other requirements." /></label></fieldset>{error && <p className="pt-error" role="alert">{error}</p>}<div className="pt-actions pt-sticky-actions"><button type="submit" className="button button-outline" disabled={busy}>{busy ? 'Saving…' : 'Save draft'}</button><button type="button" className="button button-dark" disabled={busy} onClick={event => { const formElement = (event.currentTarget as HTMLButtonElement).form; if (formElement && !formElement.reportValidity()) return; void save(event as unknown as FormEvent, true) }}>{org.verified ? 'Save and publish' : 'Save and send for review'}</button></div></form></Drawer>
}

function OpportunitiesTab({ org, notify }: { org: Org; notify: Notify }) {
  const canEdit = can(org.role, ['owner', 'admin', 'editor']); const canManage = can(org.role, ['owner', 'admin']); const canSee = can(org.role, ['owner', 'admin', 'analyst'])
  const { data, setData, error, loading, reload } = useLoad<[OrgOpportunity[], SourceAnalytics | null]>(() => Promise.all([orgsApi.opportunities(org.id), canSee ? orgsApi.analytics(org.id).catch(() => null) : Promise.resolve(null)]), [org.id])
  const [categories, setCategories] = useState<TaxonomyCategory[]>(FALLBACK_CATEGORIES)
  useEffect(() => { void orgsApi.categories().then(setCategories) }, [])
  const [editing, setEditing] = useState<OrgOpportunity | 'new' | null>(null); const [viewers, setViewers] = useState<OrgOpportunity | null>(null); const [pausing, setPausing] = useState<OrgOpportunity | null>(null)
  const [filter, setFilter] = useState('all'); const [busyId, setBusyId] = useState('')
  const posts = data?.[0] ?? []; const analytics = data?.[1] ?? null
  const upsert = (item: OrgOpportunity) => setData(current => current ? [[item, ...current[0].filter(post => post.id !== item.id)], current[1]] : current)
  const submit = async (post: OrgOpportunity) => { setBusyId(post.id); try { const item = await orgsApi.submitOpportunity(org.id, post.id); upsert(item); notify(item.status === 'published' ? `${item.title} is live on The Line.` : `${item.title} was sent for review.`) } catch (caught) { notify(errorText(caught, 'Could not submit this opportunity.'), 'bad') } finally { setBusyId('') } }
  const counts = useMemo(() => posts.reduce<Record<string, number>>((acc, post) => { acc[post.status] = (acc[post.status] ?? 0) + 1; return acc }, {}), [posts])
  const filters = [['all', 'All'], ['published', 'Live'], ['pending_review', 'In review'], ['draft', 'Drafts'], ['paused', 'Paused'], ['rejected', 'Rejected']].filter(([key]) => key === 'all' || counts[key])
  const shown = filter === 'all' ? posts : posts.filter(post => post.status === filter)
  if (loading) return <Loading label="Loading opportunities" />
  if (error) return <ErrorState message={error} onRetry={reload} />
  return <div>
    <div className="pt-toolbar"><div className="pt-filters" role="group" aria-label="Filter by status">{filters.map(([key, label]) => <button key={key} className={filter === key ? 'selected' : ''} aria-pressed={filter === key} onClick={() => setFilter(key)}>{label}{key !== 'all' && <span>{counts[key]}</span>}</button>)}</div>{canEdit && !['suspended', 'rejected'].includes(org.status) && <button className="button button-dark" onClick={() => setEditing('new')}>New opportunity</button>}</div>
    {!posts.length ? <EmptyState title="No opportunities yet" body={org.verified ? 'Post your first opportunity. It goes live as soon as you publish.' : 'Post your first opportunity. It waits for review until your organisation is verified.'} action={canEdit && !['suspended', 'rejected'].includes(org.status) ? <button className="button button-dark" onClick={() => setEditing('new')}>New opportunity</button> : undefined} /> :
      <table className="pt-table"><thead><tr><th scope="col">Opportunity</th><th scope="col">Status</th><th scope="col">Deadline</th>{canSee && <th scope="col">Views</th>}{canSee && <th scope="col">Locks</th>}<th scope="col"><span className="pt-visually-hidden">Actions</span></th></tr></thead><tbody>{shown.map(post => { const stats = analytics?.by_opportunity[post.id]; const editable = ['draft', 'rejected'].includes(post.status); return <tr key={post.id}><td data-label="Opportunity"><strong>{post.title}</strong><small>{post.category} · {post.location}</small>{post.status === 'rejected' && post.review_note && <small className="pt-bad">Review note: {post.review_note}</small>}</td><td data-label="Status"><StatusChip status={post.status} /></td><td data-label="Deadline">{post.deadline ? fmtDate(post.deadline) : 'Rolling'}</td>{canSee && <td data-label="Views">{fmtNumber(viewsOf(stats))}</td>}{canSee && <td data-label="Locks">{fmtNumber(stats?.lock ?? 0)}</td>}<td className="pt-row-actions">{canEdit && editable && <button className="button button-outline button-small" onClick={() => setEditing(post)}>Edit</button>}{canEdit && (editable || post.status === 'paused') && !['suspended', 'rejected'].includes(org.status) && <button className="button button-dark button-small" disabled={busyId === post.id} onClick={() => void submit(post)}>{busyId === post.id ? 'Working…' : org.verified ? 'Publish' : 'Send for review'}</button>}{canManage && ['published', 'pending_review'].includes(post.status) && <button className="button button-outline button-small" onClick={() => setPausing(post)}>Pause</button>}{canSee && post.status !== 'draft' && <button className="button button-outline button-small" onClick={() => setViewers(post)}>Viewers</button>}{post.status === 'published' && post.share_code && <a className="pt-link" href={`/o/${post.share_code}`}>Open</a>}</td></tr> })}</tbody></table>}
    {editing && <OpportunityForm org={org} existing={editing === 'new' ? null : editing} categories={categories} onClose={() => setEditing(null)} onSaved={(item, message) => { upsert(item); setEditing(null); notify(message) }} />}
    {viewers && <OpportunityViewersDrawer opportunity={viewers} onClose={() => setViewers(null)} />}
    {pausing && <ConfirmDialog title="Pause this opportunity?" body={<p>{pausing.title} will be hidden from The Line. You can send it again later.</p>} confirmLabel="Pause opportunity" danger onClose={() => setPausing(null)} onConfirm={async () => { await orgsApi.pauseOpportunity(org.id, pausing.id); upsert({ ...pausing, status: 'paused' }); notify(`${pausing.title} is paused.`) }} />}
  </div>
}

// --- Reels --------------------------------------------------------------------------------------
function ReelPreview({ url }: { url: string }) {
  const parsed = parseReelUrl(url)
  if (!url.trim()) return <div className="pt-reel-preview pt-reel-preview-empty"><span>Paste a YouTube or Instagram link to preview it</span></div>
  if (!parsed) return <div className="pt-reel-preview pt-reel-preview-empty pt-bad" role="alert"><span>That doesn't look like a YouTube video, Short or Instagram reel link.</span></div>
  return <div className={`pt-reel-preview pt-reel-${parsed.provider}`}>{parsed.thumbnail ? <img src={parsed.thumbnail} alt="Video thumbnail preview" /> : <span className="pt-ig-poster" aria-hidden="true">Instagram</span>}<small>{parsed.provider === 'youtube' ? (parsed.portrait ? 'YouTube Short' : 'YouTube video') : 'Instagram reel. Runners open it on Instagram.'}</small></div>
}

function ReelsTab({ org, notify }: { org: Org; notify: Notify }) {
  const canEdit = can(org.role, ['owner', 'admin', 'editor']); const canSee = can(org.role, ['owner', 'admin', 'analyst'])
  const { data, setData, error, loading, reload } = useLoad<[ManagedReel[], SourceReelAnalytics | null, OrgOpportunity[]]>(() => Promise.all([orgsApi.reels(org.id), canSee ? orgsApi.reelAnalytics(org.id).catch(() => null) : Promise.resolve(null), orgsApi.opportunities(org.id).catch(() => [] as OrgOpportunity[])]), [org.id])
  const [form, setForm] = useState({ url: '', title: '', caption: '', orientation: '' as ReelOrientation | '', opportunity_id: '', tags: '' })
  const [busy, setBusy] = useState(false); const [formError, setFormError] = useState(''); const [composer, setComposer] = useState(false)
  const [viewers, setViewers] = useState<ManagedReel | null>(null); const [removing, setRemoving] = useState<ManagedReel | null>(null)
  const reels = data?.[0] ?? []; const stats = new Map((data?.[1]?.reels ?? []).map(item => [item.reel_id, item])); const posts = (data?.[2] ?? []).filter(post => ['published', 'pending_review', 'draft'].includes(post.status))
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setFormError('')
    if (!parseReelUrl(form.url)) { setFormError('Paste a YouTube video, YouTube Short or Instagram reel link.'); return }
    setBusy(true)
    try { const created = await orgsApi.submitReel(org.id, { url: form.url.trim(), title: form.title.trim() || undefined, caption: form.caption.trim() || undefined, orientation: form.orientation || undefined, opportunity_id: form.opportunity_id || undefined, tags: form.tags.split(',').map(tag => tag.trim()).filter(Boolean).slice(0, 12) }); setData(current => current ? [[created, ...current[0]], current[1], current[2]] : current); setForm({ url: '', title: '', caption: '', orientation: '', opportunity_id: '', tags: '' }); setComposer(false); notify(created.status === 'published' ? 'Reel published.' : 'Reel sent for review.') } catch (caught) { setFormError(errorText(caught, 'Could not add this reel.')) } finally { setBusy(false) }
  }
  if (loading) return <Loading label="Loading reels" />
  if (error) return <ErrorState message={error} onRetry={reload} />
  return <div>
    <div className="pt-toolbar"><p className="pt-muted">Short videos about your opportunities. YouTube reels play in Twual. Instagram reels open on Instagram.</p>{canEdit && !['suspended', 'rejected'].includes(org.status) && <button className="button button-dark" onClick={() => setComposer(true)}>Add reel</button>}</div>
    {reels.length ? <ul className="pt-reel-grid">{reels.map(reel => { const s = stats.get(reel.id); return <li key={reel.id} className="pt-reel-card"><div className={`pt-reel-thumb pt-reel-${reel.orientation}`}>{reel.thumbnail_url ? <img src={reel.thumbnail_url} alt="" loading="lazy" /> : <span className="pt-ig-poster" aria-hidden="true">{reel.provider === 'instagram' ? 'Instagram' : 'YouTube'}</span>}<StatusChip status={reel.status} /></div><div className="pt-reel-body"><strong>{reel.title}</strong>{reel.opportunity && <small>Linked to {reel.opportunity.title}</small>}{reel.status === 'rejected' && reel.review_note && <small className="pt-bad">Review note: {reel.review_note}</small>}{canSee && <dl className="pt-reel-stats"><div><dt>Views</dt><dd>{fmtNumber(s?.views ?? reel.stats.views)}</dd></div><div><dt>Watch time</dt><dd>{fmtDuration(s?.total_watch_seconds ?? 0)}</dd></div><div><dt>Completion</dt><dd>{s ? fmtPercent(s.completion_rate) : '—'}</dd></div><div><dt>Now</dt><dd>{fmtNumber(s?.watchers_now ?? reel.stats.watchers_now)}</dd></div></dl>}<div className="pt-row-actions">{canSee && <button className="button button-outline button-small" onClick={() => setViewers(reel)}>Viewers</button>}{reel.status === 'published' && <a className="pt-link" href={`/r/${reel.share_code}`}>Open</a>}{canEdit && <button className="pt-link pt-bad" onClick={() => setRemoving(reel)}>Delete</button>}</div></div></li> })}</ul> : <EmptyState title="No reels yet" body="Add a YouTube or Instagram link to show Runners what your opportunity is like." action={canEdit && !['suspended', 'rejected'].includes(org.status) ? <button className="button button-dark" onClick={() => setComposer(true)}>Add reel</button> : undefined} />}
    {composer && <Drawer title="Add a reel" subtitle={org.name} onClose={() => setComposer(false)}><form className="pt-form" onSubmit={submit}><label>Video link<input required type="url" inputMode="url" value={form.url} onChange={event => setForm({ ...form, url: event.target.value })} placeholder="https://youtube.com/shorts/… or https://instagram.com/reel/…" /></label><ReelPreview url={form.url} /><label>Title<input maxLength={240} value={form.title} onChange={event => setForm({ ...form, title: event.target.value })} /><small>Leave empty to use the video's own title.</small></label><label>Caption<textarea rows={3} maxLength={2200} value={form.caption} onChange={event => setForm({ ...form, caption: event.target.value })} /></label><div className="pt-grid-2"><label>Orientation<select value={form.orientation} onChange={event => setForm({ ...form, orientation: event.target.value as ReelOrientation | '' })}><option value="">Detect automatically</option><option value="portrait">Portrait</option><option value="landscape">Landscape</option></select></label><label>Linked opportunity<select value={form.opportunity_id} onChange={event => setForm({ ...form, opportunity_id: event.target.value })}><option value="">None</option>{posts.map(post => <option key={post.id} value={post.id}>{post.title}</option>)}</select></label></div><label>Tags<input value={form.tags} onChange={event => setForm({ ...form, tags: event.target.value })} placeholder="scholarship, engineering, lagos" /><small>Comma separated, up to 12.</small></label>{formError && <p className="pt-error" role="alert">{formError}</p>}<div className="pt-actions"><button type="button" className="button button-outline" onClick={() => setComposer(false)}>Cancel</button><button className="button button-dark" disabled={busy}>{busy ? 'Adding…' : org.verified ? 'Publish reel' : 'Send for review'}</button></div></form></Drawer>}
    {viewers && <ReelViewersDrawer reel={viewers} onClose={() => setViewers(null)} />}
    {removing && <ConfirmDialog title="Delete this reel?" body={<p>{removing.title} will be removed from Twual and its analytics will no longer show here. This cannot be undone.</p>} confirmLabel="Delete reel" danger onClose={() => setRemoving(null)} onConfirm={async () => { await orgsApi.removeReel(org.id, removing.id); setData(current => current ? [current[0].filter(item => item.id !== removing.id), current[1], current[2]] : current); notify('Reel deleted.') }} />}
  </div>
}

// --- Team ---------------------------------------------------------------------------------------
const ROLES: Array<[MemberRole, string]> = [['owner', 'Owner: everything, including the team'], ['admin', 'Admin: profile, team, posts and analytics'], ['editor', 'Editor: drafts and submits posts and reels'], ['analyst', 'Analyst: sees analytics only']]
function TeamTab({ org, me, notify }: { org: Org; me: MeResponse | null; notify: Notify }) {
  const { data, setData, error, loading, reload } = useLoad<OrgMember[]>(() => orgsApi.members(org.id), [org.id])
  const invites = useLoad<OrgInvitation[]>(() => orgsApi.invitations(org.id), [org.id])
  const [invite, setInvite] = useState({ email: '', role: 'editor' as MemberRole }); const [busy, setBusy] = useState(false); const [formError, setFormError] = useState('')
  const [removing, setRemoving] = useState<OrgMember | null>(null); const [revoking, setRevoking] = useState<OrgInvitation | null>(null); const [savingId, setSavingId] = useState('')
  const isOwner = org.role === 'owner'
  const send = async (event: FormEvent) => { event.preventDefault(); setBusy(true); setFormError(''); try { const created = await orgsApi.invite(org.id, { email: invite.email.trim(), role: invite.role }); invites.setData(current => [created, ...(current ?? []).filter(item => item.email !== created.email)]); notify(`Invitation sent to ${invite.email.trim()}.`); setInvite({ email: '', role: invite.role }) } catch (caught) { setFormError(errorText(caught, 'Could not send the invitation.')) } finally { setBusy(false) } }
  const changeRole = async (member: OrgMember, role: MemberRole) => { setSavingId(member.user_id); try { const members = await orgsApi.updateMember(org.id, member.user_id, role); setData(Array.isArray(members) ? members : current => current?.map(item => item.user_id === member.user_id ? { ...item, role } : item) ?? current); notify(`${member.full_name || member.email} is now ${article(role)} ${role}.`) } catch (caught) { notify(errorText(caught, 'Could not change the role.'), 'bad') } finally { setSavingId('') } }
  const roleOptions = ROLES.filter(([value]) => isOwner || value !== 'owner')
  return <div className="pt-team">
    <section className="pt-card"><h2>Invite a teammate</h2><form className="pt-form pt-invite" onSubmit={send}><label>Email<input required type="email" value={invite.email} onChange={event => setInvite({ ...invite, email: event.target.value })} placeholder="colleague@organisation.org" /></label><label>Role<select value={invite.role} onChange={event => setInvite({ ...invite, role: event.target.value as MemberRole })}>{roleOptions.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></label><button className="button button-dark" disabled={busy}>{busy ? 'Sending…' : 'Send invitation'}</button></form>{formError && <p className="pt-error" role="alert">{formError}</p>}<p className="pt-muted">Invitations expire after 7 days and work only for the email address you enter.</p></section>
    <section className="pt-section"><h2>Members</h2>{loading ? <Loading /> : error ? <ErrorState message={error} onRetry={reload} /> : data?.length ? <table className="pt-table"><thead><tr><th scope="col">Name</th><th scope="col">Email</th><th scope="col">Role</th><th scope="col"><span className="pt-visually-hidden">Actions</span></th></tr></thead><tbody>{data.map(member => { const self = member.user_id === me?.id; const locked = self || (member.role === 'owner' && !isOwner); return <tr key={member.user_id}><td data-label="Name"><strong>{member.full_name || '—'}</strong>{self && <small>You</small>}</td><td data-label="Email">{member.email}</td><td data-label="Role">{locked ? <span className="pt-role">{member.role}</span> : <select aria-label={`Role for ${member.full_name || member.email}`} value={member.role} disabled={savingId === member.user_id} onChange={event => void changeRole(member, event.target.value as MemberRole)}>{roleOptions.map(([value]) => <option key={value} value={value}>{value}</option>)}</select>}</td><td className="pt-row-actions">{!locked && <button className="pt-link pt-bad" onClick={() => setRemoving(member)}>Remove</button>}</td></tr> })}</tbody></table> : <EmptyState title="Just you so far" body="Invite colleagues so they can draft posts or see analytics." />}</section>
    <section className="pt-section"><h2>Pending invitations</h2>{invites.loading ? <Loading /> : invites.error ? <ErrorState message={invites.error} onRetry={invites.reload} /> : invites.data?.filter(item => item.status === 'pending').length ? <table className="pt-table"><thead><tr><th scope="col">Email</th><th scope="col">Role</th><th scope="col">Expires</th><th scope="col"><span className="pt-visually-hidden">Actions</span></th></tr></thead><tbody>{invites.data.filter(item => item.status === 'pending').map(item => <tr key={item.id}><td data-label="Email"><strong>{item.email}</strong></td><td data-label="Role"><span className="pt-role">{item.role}</span></td><td data-label="Expires">{fmtDate(item.expires_at)}</td><td className="pt-row-actions">{(isOwner || item.role !== 'owner') && <button className="pt-link pt-bad" onClick={() => setRevoking(item)}>Withdraw</button>}</td></tr>)}</tbody></table> : <p className="pt-muted">No invitations waiting.</p>}</section>
    {removing && <ConfirmDialog title="Remove this member?" body={<p>{removing.full_name || removing.email} will lose access to {org.name} on Twual straight away.</p>} confirmLabel="Remove member" danger onClose={() => setRemoving(null)} onConfirm={async () => { await orgsApi.removeMember(org.id, removing.user_id); setData(current => current?.filter(item => item.user_id !== removing.user_id) ?? current); notify(`${removing.full_name || removing.email} was removed.`) }} />}
    {revoking && <ConfirmDialog title="Withdraw this invitation?" body={<p>The link sent to {revoking.email} will stop working. You can invite them again later.</p>} confirmLabel="Withdraw invitation" danger onClose={() => setRevoking(null)} onConfirm={async () => { await orgsApi.revokeInvitation(org.id, revoking.id); invites.setData(current => current?.filter(item => item.id !== revoking.id) ?? current); notify(`Invitation to ${revoking.email} withdrawn.`) }} />}
  </div>
}

// ---------------------------------------------------------------------------------------------
// Entry
// ---------------------------------------------------------------------------------------------
export default function SourceWorkspace({ mode = 'dashboard' }: { mode?: 'dashboard' | 'onboard' | 'accept' }) {
  const signedIn = useSignedIn()
  if (!signedIn) {
    const redirect = window.location.pathname + window.location.search
    if (mode === 'accept') return <AcceptSignedOut />
    if (mode === 'onboard') return <PortalAuth title="Bring your organisation to Twual" intro="Create an account with your work email. Next, you'll set up your organisation's profile and send verification evidence." redirect={redirect} initialTab="signup" />
    return <PortalAuth title="Organisation workspace" intro="Post opportunities and reels, manage your team and see who your posts reach." redirect={redirect} aside={<p className="pt-auth-foot">New to Twual? <a href="/partners/onboard">Set up your organisation</a></p>} />
  }
  if (mode === 'accept') return <AcceptInvitation />
  if (mode === 'onboard') return <OnboardWizard />
  return <Dashboard />
}
