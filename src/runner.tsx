// Workstream F owns this file: the Runner app (auth gate, onboarding, The Line, Locker, Trail, settings).
import { Component, FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ErrorInfo, ReactNode } from 'react'
import { ApiError, type LineItem, type MeResponse, type Move, type OnboardingState, type Opportunity, type Quota, type Resume, twualApi } from './lib/api'
import { downloadJson, errorMessage, isQuotaError, isTeaser, runnerApi, safeRedirect, setPageMeta, type CvSuggestions, type LineTeaser, type MoveStep, type Taxonomy } from './lib/api/runner'
import { navigate, usePathname } from './lib/router'
import { session } from './lib/session'
import { AuthScreen, VerifyEmailBanner } from './auth'
import { BillingPanel, BillingResult } from './billing'
import { NotificationBell } from './notifications'
import { ShareButton } from './share'
import './styles/runner.css'

const moveStatuses = ['planned', 'started', 'submitted', 'landed', 'withdrawn']
const PAGE = 20
const PRO_PRICE = '₦999/month'
const noop = () => undefined

function initials(value: string) { return value.split(/\s+/).map(part => part[0]).join('').slice(0, 2).toUpperCase() || 'TW' }
function deadlineLabel(value: string | null) {
  if (!value) return 'No closing date'
  const hours = Math.ceil((new Date(value).getTime() - Date.now()) / 3600000)
  if (hours <= 0) return 'Closed'
  if (hours < 48) return `${hours}h left`
  return `${Math.ceil(hours / 24)}d left`
}
const dateTime = (value?: string | null) => value ? new Date(value).toLocaleString('en-NG', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : ''
const capitalise = (value: string) => value ? value[0].toUpperCase() + value.slice(1) : value
function friendlyField(field: string) { return field.replaceAll('_', ' ') }

/** Label lookups for slugs stored on the profile. */
function useLabels(taxonomy: Taxonomy | null) {
  return useMemo(() => {
    const map = new Map<string, string>()
    taxonomy?.categories.forEach(item => map.set(item.slug, item.label))
    taxonomy?.interest_fields.forEach(field => field.tags.forEach(tag => map.set(tag.slug, tag.label)))
    taxonomy?.career_stages.forEach(item => map.set(`stage:${item.slug}`, item.label))
    taxonomy?.education_levels.forEach(item => map.set(`edu:${item.slug}`, item.label))
    return { interest: (slug: string) => map.get(slug) || slug.replaceAll('-', ' '), stage: (slug?: string | null) => slug ? map.get(`stage:${slug}`) || slug : '', education: (slug?: string | null) => slug ? map.get(`edu:${slug}`) || slug : '' }
  }, [taxonomy])
}

/** Map stored or legacy interest names onto taxonomy slugs, dropping values the taxonomy cannot place. */
function knownInterests(values: string[], taxonomy: Taxonomy): string[] {
  const lookup = new Map<string, string>()
  taxonomy.categories.forEach(item => { lookup.set(item.slug, item.slug); lookup.set(item.label.toLowerCase(), item.slug); lookup.set(`${item.label.toLowerCase()}s`, item.slug) })
  taxonomy.interest_fields.forEach(field => field.tags.forEach(tag => { lookup.set(tag.slug, tag.slug); lookup.set(tag.label.toLowerCase(), tag.slug) }))
  return [...new Set(values.map(value => lookup.get(value.toLowerCase())).filter((value): value is string => Boolean(value)))]
}

class RunnerErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error('Runner crashed', error, info.componentStack) }
  render() { return this.state.failed ? <main className="runner-crash" role="alert"><span className="empty-orbit">t</span><h1>Something went wrong.</h1><p>Your Locker and Trail are safe. Reload to pick up where you left off.</p><button className="button button-accent" onClick={() => window.location.reload()}>Reload Twual ↗</button></main> : this.props.children }
}

function QuotaMeter({ quota }: { quota: Quota | null }) {
  if (!quota || quota.plan !== 'free' || !quota.limit) return null
  const used = Math.min(quota.used, quota.limit); const left = quota.remaining ?? Math.max(0, quota.limit - used)
  return <div className={`quota-meter ${left === 0 ? 'quota-empty' : ''}`} role="status"><div><strong>{used} of {quota.limit} today</strong><span>{left === 0 ? 'Fresh opportunities unlock at midnight.' : `${left} more to open · resets at midnight`}</span></div><div className="quota-bar" aria-hidden="true"><i style={{ width: `${(used / quota.limit) * 100}%` }} /></div>{left === 0 && <a className="button button-small button-accent" href="/app/billing">Go Pro · {PRO_PRICE}</a>}</div>
}

function UpsellNote({ text = 'You have opened today\'s 5 free opportunities.' }: { text?: string }) { return <p className="upsell-note" role="status">{text} <a href="/app/billing">Unlock unlimited with Pro, {PRO_PRICE} ↗</a></p> }

function TeaserCard({ teaser }: { teaser: LineTeaser }) {
  return <article className="line-card teaser-card" aria-label={`Locked ${teaser.category} opportunity`}>
    <div className="teaser-blur" aria-hidden="true"><div className="line-card-media"><span>{teaser.category}</span><strong>{initials(teaser.title_hint)}</strong></div><div className="teaser-lines"><i /><i /><i /></div></div>
    <div className="teaser-body"><div className="line-card-source">{teaser.organisation?.logo_url ? <img className="source-avatar" src={teaser.organisation.logo_url} alt="" /> : <span className="source-avatar">{initials(teaser.organisation?.name || 'Twual')}</span>}<span><strong>{teaser.organisation?.name || 'A Twual Source'}</strong><small>{teaser.category} · {teaser.location}</small></span><span className="deadline">{deadlineLabel(teaser.deadline)}</span></div><h2>{teaser.title_hint}</h2><p>You have opened today's free picks. This one is waiting.</p><a className="button button-accent" href="/app/billing">Unlock unlimited with Pro, {PRO_PRICE} ↗</a><small>Or come back after midnight: 5 more open free every day.</small></div>
  </article>
}

function SourceLine({ opportunity, score }: { opportunity: Opportunity; score?: number | null }) {
  const org = opportunity.organisation; const name = org?.name || opportunity.source?.name || 'Twual Source'
  return <div className="line-card-source">{org?.logo_url ? <img className="source-avatar" src={org.logo_url} alt="" /> : <span className="source-avatar">{opportunity.source?.initials || initials(name)}</span>}<span>{org?.slug ? <a href={`/orgs/${org.slug}`}><strong>{name}{org.verified && <b className="verified-tick" aria-label="Verified"> ✓</b>}</strong></a> : <strong>{name}</strong>}<small>{org?.verified ? 'Verified Source' : opportunity.source?.tier || opportunity.verification_label} · {opportunity.category}{opportunity.subcategory ? ` · ${opportunity.subcategory}` : ''}</small></span><span className="fit-score" title="How well this matches your profile"><strong>{score ?? '—'}</strong><small>FIT</small></span></div>
}

function OpportunityCard({ opportunity, onChanged, onMove, onOpen, onQuota }: { opportunity: Opportunity; onChanged: (patch: Partial<Opportunity>) => void; onMove: (item: Opportunity) => void; onOpen: (id: string) => void; onQuota: () => void }) {
  const [busy, setBusy] = useState(false); const [menu, setMenu] = useState(false); const [note, setNote] = useState<ReactNode>(''); const cardRef = useRef<HTMLElement>(null)
  useEffect(() => {
    const node = cardRef.current; if (!node || !('IntersectionObserver' in window)) return
    const observer = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) { void twualApi.impression('', opportunity.id).catch(noop); observer.disconnect() } }, { threshold: 0.45 })
    observer.observe(node); return () => observer.disconnect()
  }, [opportunity.id])
  const toggleLock = async () => { setBusy(true); setNote(''); try { if (opportunity.is_locked) await twualApi.unlock('', opportunity.id); else await twualApi.lock('', opportunity.id); onChanged({ is_locked: !opportunity.is_locked }) } catch (reason) { if (isQuotaError(reason)) { setNote(<UpsellNote />); onQuota() } else setNote(errorMessage(reason, 'Could not update your Locker')) } finally { setBusy(false) } }
  const report = async () => { const details = window.prompt('What should Trustcore review about this listing? (e.g. asks for payment, wrong deadline)'); setMenu(false); if (!details) return; try { await twualApi.report('', opportunity.id, /pay|fee|money/i.test(details) ? 'payment_demand' : 'other', details.slice(0, 3000)); setNote('Thanks. Trustcore will review this listing.') } catch (reason) { setNote(errorMessage(reason, 'Could not send your report')) } }
  const hide = async () => { setMenu(false); try { await twualApi.feedback('', opportunity.id, 'not_relevant'); onChanged({ status: 'hidden' }) } catch (reason) { setNote(errorMessage(reason, 'Could not hide this')) } }
  return <article className="line-card" ref={cardRef}>
    <div className="line-card-body">
      <SourceLine opportunity={opportunity} score={opportunity.fit_score} />
      <div className="line-card-title-row"><div><p className="line-eyebrow">{opportunity.sponsored ? 'SPONSORED' : opportunity.deadline_status === 'closing_soon' ? 'CLOSING SOON' : 'IN YOUR LINE'}</p><h2><button className="title-button" onClick={() => onOpen(opportunity.id)}>{opportunity.title}</button></h2></div><span className={`deadline ${opportunity.deadline_status === 'closing_soon' ? 'deadline-soon' : ''}`}>{deadlineLabel(opportunity.deadline)}</span></div>
      <p className="line-summary">{opportunity.summary}</p>
      <div className="line-card-detail-grid"><div><small>VALUE</small><strong>{opportunity.value?.label || opportunity.benefits?.join(' · ') || 'See official listing'}</strong></div><div><small>EFFORT</small><strong>{opportunity.effort?.label || 'Standard'}{opportunity.effort?.minutes ? ` · ${opportunity.effort.minutes} min` : ''}</strong></div><div><small>WHERE</small><strong>{opportunity.where?.label || opportunity.location}</strong></div><div><small>LEVEL</small><strong>{opportunity.level || 'Open eligibility'}</strong></div></div>
      <div className="line-card-tags">{(opportunity.matched_factors || []).slice(0, 3).map(factor => <span className="tag tag-match" key={factor}>✓ {factor}</span>)}{(opportunity.missing_requirements || []).slice(0, 2).map(factor => <span className="tag" key={factor}>Check {factor}</span>)}</div>
      <p className="fit-explanation"><span>Why this may be for you</span>{opportunity.fit_reason || 'Complete more of your profile to see a clearer match explanation.'}</p>
      <div className="line-card-actions"><button className={`button ${opportunity.is_locked ? 'button-accent' : 'button-dark'}`} onClick={() => void toggleLock()} disabled={busy} aria-pressed={Boolean(opportunity.is_locked)}>{busy ? 'Saving…' : opportunity.is_locked ? 'Locked ✓' : 'Lock it'}</button><button className="button button-outline" onClick={() => onMove(opportunity)}>Move</button><a className="button button-outline" href={opportunity.application_url} target="_blank" rel="noopener noreferrer" onClick={() => void twualApi.recordEvent('', opportunity.id, 'click').catch(noop)}>Apply ↗</a><ShareButton compact targetType="opportunity" targetId={opportunity.id} title={opportunity.title} fallbackPath={opportunity.share_code ? `/o/${opportunity.share_code}` : null} className="icon-button" /><button className="icon-button" aria-label={`More actions for ${opportunity.title}`} aria-expanded={menu} onClick={() => setMenu(current => !current)}>•••</button></div>
      {menu && <div className="line-card-menu" role="menu"><button role="menuitem" onClick={() => { setMenu(false); onOpen(opportunity.id) }}>View full details</button><button role="menuitem" onClick={() => void hide()}>Not for me</button><button role="menuitem" onClick={() => void report()}>Report listing</button></div>}
      {note && <div className="card-note" role="status">{note}</div>}
    </div>
  </article>
}

function MovePanel({ opportunityId, title, current, onClose, onSaved, onQuota }: { opportunityId: string; title: string; current?: Move; onClose: () => void; onSaved: (move: Move) => void; onQuota: () => void }) {
  const [status, setStatus] = useState(current?.status || 'planned'); const [notes, setNotes] = useState(current?.notes || ''); const [busy, setBusy] = useState(false); const [error, setError] = useState<ReactNode>('')
  const [history, setHistory] = useState<MoveStep[]>([])
  useEffect(() => { if (current) runnerApi.trailHistory(opportunityId).then(setHistory).catch(noop) }, [opportunityId])
  const save = async () => { setBusy(true); setError(''); try { onSaved(await twualApi.move('', opportunityId, { status, notes })); onClose() } catch (reason) { if (isQuotaError(reason)) { setError(<UpsellNote />); onQuota() } else setError(errorMessage(reason, 'Could not save this Move')) } finally { setBusy(false) } }
  return <Dialog label="Move" onClose={onClose}><p className="kicker">MOVE TRAIL</p><h2 id="dialog-title">Keep {title}<br /><em>moving forward.</em></h2><label>Current status<select value={status} onChange={event => setStatus(event.target.value)}>{moveStatuses.map(value => <option key={value} value={value}>{capitalise(value)}</option>)}</select></label><label>Next note or action<textarea rows={4} maxLength={2000} value={notes} onChange={event => setNotes(event.target.value)} placeholder="e.g. Ask for a reference by Friday" /></label>{error && <div className="form-error" role="alert">{error}</div>}<button className="button button-dark" onClick={() => void save()} disabled={busy}>{busy ? 'Saving…' : 'Save Move ↗'}</button>{history.length > 0 && <TrailTimeline steps={history} />}</Dialog>
}

function Dialog({ label, onClose, children, wide = false }: { label: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    panel.current?.querySelector<HTMLElement>('button, a, input, select, textarea')?.focus()
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey); document.body.classList.add('modal-open')
    return () => { document.removeEventListener('keydown', onKey); document.body.classList.remove('modal-open'); previous?.focus?.() }
  }, [])
  return <div className="runner-modal" role="presentation" onMouseDown={onClose}><div ref={panel} className={`runner-dialog ${wide ? 'details-dialog' : ''}`} role="dialog" aria-modal="true" aria-labelledby="dialog-title" aria-label={label} onMouseDown={event => event.stopPropagation()}><button className="dialog-close" onClick={onClose} aria-label={`Close ${label}`}>×</button>{children}</div></div>
}

function TrailTimeline({ steps }: { steps: MoveStep[] }) {
  return <ol className="trail-timeline" aria-label="Move history">{steps.map(step => <li key={step.id}><b>{capitalise(step.status)}</b><time dateTime={step.created_at}>{dateTime(step.created_at)}</time>{step.notes && <p>{step.notes}</p>}</li>)}</ol>
}

function OpportunityDetails({ id, onClose, onMove, onChanged, onQuota }: { id: string; onClose: () => void; onMove: (item: Opportunity) => void; onChanged: (item: Opportunity) => void; onQuota: () => void }) {
  const [item, setItem] = useState<Opportunity | null>(null); const [eligibility, setEligibility] = useState<{ matched: string[]; missing: string[] } | null>(null); const [state, setState] = useState<'loading' | 'ready' | 'quota' | 'error'>('loading'); const [error, setError] = useState(''); const [busy, setBusy] = useState(false)
  useEffect(() => {
    let active = true
    twualApi.getOpportunity('', id).then(next => { if (!active) return; setItem(next); setState('ready'); twualApi.getEligibility('', id).then(result => active && setEligibility(result)).catch(noop) }).catch(reason => { if (!active) return; if (isQuotaError(reason)) { setState('quota'); onQuota() } else { setError(reason instanceof ApiError && reason.status === 404 ? 'This opportunity is no longer open.' : errorMessage(reason, 'Could not load this opportunity')); setState('error') } })
    return () => { active = false }
  }, [id])
  const toggleLock = async () => { if (!item) return; setBusy(true); try { if (item.is_locked) await twualApi.unlock('', item.id); else await twualApi.lock('', item.id); const next = { ...item, is_locked: !item.is_locked }; setItem(next); onChanged(next) } catch (reason) { setError(errorMessage(reason, 'Could not update your Locker')) } finally { setBusy(false) } }
  if (state !== 'ready' || !item) return <Dialog label="Opportunity details" onClose={onClose}>{state === 'loading' ? <p className="runner-status" aria-busy="true">Loading opportunity…</p> : state === 'quota' ? <><p className="kicker">TODAY'S FREE PICKS ARE USED</p><h2 id="dialog-title">Five a day,<br /><em>free forever.</em></h2><p>You have opened today's 5 free opportunities. More open at midnight, Lagos time.</p><a className="button button-accent" href="/app/billing">Unlock unlimited with Pro, {PRO_PRICE} ↗</a></> : <><h2 id="dialog-title">Not available</h2><p className="form-error" role="alert">{error}</p></>}</Dialog>
  const steps = item.application_steps?.length ? item.application_steps : ['Review the official source', 'Prepare the required documents', 'Apply before the closing date']
  const eligibilityText = Object.entries(item.eligibility || {}).filter(([, value]) => value !== null && value !== '' && value !== undefined).map(([key, value]) => `${friendlyField(key)}: ${Array.isArray(value) ? value.join(', ') : typeof value === 'boolean' ? (value ? 'yes' : 'no') : String(value)}`)
  return <Dialog label="Opportunity details" onClose={onClose} wide>
    <SourceLine opportunity={item} score={item.fit_score} />
    <p className="kicker details-kicker">{item.category} · {item.location} · {deadlineLabel(item.deadline)}</p><h2 id="dialog-title">{item.title}</h2><p>{item.summary}</p>
    {item.fit_reason && <p className="fit-explanation"><span>Why this may be for you</span>{item.fit_reason}</p>}
    {item.benefits?.length > 0 && <div className="details-section"><h3>What you get</h3><ul>{item.benefits.map(benefit => <li key={benefit}>{benefit}</li>)}</ul></div>}
    <div className="details-section"><h3>Eligibility</h3>{eligibilityText.length ? <ul>{eligibilityText.map(line => <li key={line}>{line}</li>)}</ul> : <p>See the official opportunity page for full eligibility.</p>}{eligibility && (eligibility.matched.length > 0 || eligibility.missing.length > 0) && <div className="line-card-tags">{eligibility.matched.map(key => <span className="tag tag-match" key={key}>✓ {friendlyField(key)}</span>)}{eligibility.missing.map(key => <span className="tag" key={key}>Check {friendlyField(key)}</span>)}</div>}</div>
    {item.required_documents && item.required_documents.length > 0 && <div className="details-section"><h3>Documents</h3><ul>{item.required_documents.map(doc => <li key={doc}>{doc}</li>)}</ul></div>}
    <div className="details-section"><h3>Application steps</h3><ol>{steps.map(step => <li key={step}>{step}</li>)}</ol></div>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="details-actions"><a className="button button-accent" href={item.application_url} target="_blank" rel="noopener noreferrer" onClick={() => void twualApi.recordEvent('', item.id, 'click').catch(noop)}>Apply on official site ↗</a><button className="button button-dark" onClick={() => void toggleLock()} disabled={busy}>{item.is_locked ? 'Locked ✓' : 'Lock it'}</button><button className="button button-outline" onClick={() => onMove(item)}>Move</button><ShareButton targetType="opportunity" targetId={item.id} title={item.title} fallbackPath={item.share_code ? `/o/${item.share_code}` : null} /></div>
  </Dialog>
}

function Chip({ selected, onClick, children, title }: { selected: boolean; onClick: () => void; children: ReactNode; title?: string }) { return <button type="button" className={`chip ${selected ? 'selected' : ''}`} aria-pressed={selected} onClick={onClick} title={title}>{children}<span aria-hidden="true">{selected ? '✓' : '+'}</span></button> }

function CvStep({ taxonomy, resume: initialResume, onApplied }: { taxonomy: Taxonomy; resume: Resume | null; onApplied: (profile: { skills: string[]; interests: string[]; career_stage: string | null; education_level?: string | null }) => void }) {
  const labels = useLabels(taxonomy)
  const [resume, setResume] = useState<Resume | null>(initialResume); const [suggestions, setSuggestions] = useState<CvSuggestions | null>(null); const [picked, setPicked] = useState<{ skills: string[]; interests: string[]; stage: boolean; education: boolean }>({ skills: [], interests: [], stage: false, education: false })
  const [busy, setBusy] = useState(''); const [error, setError] = useState(''); const [applied, setApplied] = useState(false)
  const upload = async (file?: File) => {
    if (!file) return
    if (file.size > 5 * 1024 * 1024) return setError('Your CV must be 5MB or smaller.')
    if (!/\.(pdf|docx)$/i.test(file.name)) return setError('Upload your CV as a PDF or DOCX file.')
    setError(''); setApplied(false); setSuggestions(null)
    try {
      setBusy('Uploading…'); const uploaded = await twualApi.uploadResume('', file); setResume(uploaded)
      setBusy('Reading your CV…'); const parsed = await runnerApi.parseResume(uploaded.id); setResume(parsed); setSuggestions(parsed.suggestions)
      setPicked({ skills: parsed.suggestions.skills, interests: parsed.suggestions.interests, stage: Boolean(parsed.suggestions.career_stage), education: Boolean(parsed.suggestions.education_level) })
    } catch (reason) { setError(errorMessage(reason, 'Could not read your CV. You can still fill your profile by hand.')) } finally { setBusy('') }
  }
  const toggle = (key: 'skills' | 'interests', value: string) => setPicked(current => ({ ...current, [key]: current[key].includes(value) ? current[key].filter(item => item !== value) : [...current[key], value] }))
  const apply = async () => {
    if (!resume || !suggestions) return
    setBusy('Adding to your profile…'); setError('')
    try { const { profile } = await runnerApi.applyResume(resume.id, { skills: picked.skills, interests: picked.interests, career_stage: picked.stage && suggestions.career_stage ? suggestions.career_stage : undefined, education_level: picked.education && suggestions.education_level ? suggestions.education_level : undefined }); onApplied(profile); setApplied(true) } catch (reason) { setError(errorMessage(reason, 'Could not update your profile')) } finally { setBusy('') }
  }
  const nothing = suggestions && !suggestions.skills.length && !suggestions.interests.length && !suggestions.career_stage && !suggestions.education_level
  return <div className="cv-step">
    <label className="upload-box"><input type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={event => { void upload(event.target.files?.[0]); event.target.value = '' }} disabled={Boolean(busy)} /><span>{busy || (resume ? `${resume.filename} · ${resume.parse_status.replaceAll('_', ' ')}` : 'Choose a CV from this device')}</span><small>Optional · PDF or DOCX · up to 5MB</small></label>
    {error && <p className="form-error" role="alert">{error}</p>}
    {suggestions && !applied && (nothing ? <p className="review-facts">We could not find new facts in this CV. Your profile is unchanged.</p> : <div className="cv-suggestions" aria-live="polite"><strong>We found these in your CV. Keep what is right.</strong>
      {suggestions.skills.length > 0 && <fieldset><legend>Skills</legend><div className="chip-row">{suggestions.skills.map(skill => <Chip key={skill} selected={picked.skills.includes(skill)} onClick={() => toggle('skills', skill)}>{skill}</Chip>)}</div></fieldset>}
      {suggestions.interests.length > 0 && <fieldset><legend>Interests</legend><div className="chip-row">{suggestions.interests.map(slug => <Chip key={slug} selected={picked.interests.includes(slug)} onClick={() => toggle('interests', slug)}>{labels.interest(slug)}</Chip>)}</div></fieldset>}
      {(suggestions.career_stage || suggestions.education_level) && <fieldset><legend>Stage and education</legend><div className="chip-row">{suggestions.career_stage && <Chip selected={picked.stage} onClick={() => setPicked(current => ({ ...current, stage: !current.stage }))}>{labels.stage(suggestions.career_stage)}</Chip>}{suggestions.education_level && <Chip selected={picked.education} onClick={() => setPicked(current => ({ ...current, education: !current.education }))}>{labels.education(suggestions.education_level)}</Chip>}</div></fieldset>}
      {(suggestions.languages.length > 0 || suggestions.years_experience) && <p className="cv-facts">{suggestions.languages.length > 0 && <>Languages: {suggestions.languages.join(', ')}. </>}{suggestions.years_experience ? <>About {suggestions.years_experience} years of experience.</> : null}</p>}
      <button type="button" className="button button-dark" onClick={() => void apply()} disabled={Boolean(busy)}>Add selected to my profile ↗</button><span className="cv-hint">Nothing changes until you confirm.</span>
    </div>)}
    {applied && <p className="review-facts" role="status">Added to your profile ✓</p>}
  </div>
}

type ProfileDraft = { nationality: string; location: string; career_stage: string; education_level: string; interests: string[]; skills: string[] }

function OnboardingWizard({ state, me, taxonomy, onComplete, onSignOut }: { state: OnboardingState; me: MeResponse | null; taxonomy: Taxonomy; onComplete: () => void; onSignOut: () => void }) {
  const saved = me?.profile
  const [step, setStep] = useState(0); const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [tagSearch, setTagSearch] = useState(''); const [skillInput, setSkillInput] = useState('')
  const [profile, setProfile] = useState<ProfileDraft>(() => ({ nationality: state.nationality || saved?.nationality || 'Nigerian', location: state.location || saved?.location || '', career_stage: state.career_stage || saved?.career_stage || '', education_level: state.education_level || saved?.education_level || '', interests: knownInterests(state.interests || saved?.interests || [], taxonomy), skills: state.skills || saved?.skills || [] }))
  const [constraints, setConstraints] = useState<Record<string, unknown>>(state.constraints || {})
  const categorySlugs = useMemo(() => new Set(taxonomy.categories.map(item => item.slug)), [taxonomy])
  const nationalities = taxonomy.nationalities.includes(profile.nationality) || !profile.nationality ? taxonomy.nationalities : [profile.nationality, ...taxonomy.nationalities]
  const locationKnown = !profile.location || taxonomy.locations.some(item => item.label === profile.location)
  const toggleInterest = (slug: string) => setProfile(current => ({ ...current, interests: current.interests.includes(slug) ? current.interests.filter(value => value !== slug) : [...current.interests, slug] }))
  const addSkill = (raw: string) => { const values = raw.split(',').map(value => value.trim()).filter(Boolean); if (!values.length) return; setProfile(current => ({ ...current, skills: [...current.skills, ...values.filter(value => !current.skills.some(skill => skill.toLowerCase() === value.toLowerCase()))].slice(0, 60) })); setSkillInput('') }
  const stepFields = (index: number) => index === 0 ? { profile: { nationality: profile.nationality, location: profile.location, career_stage: profile.career_stage, education_level: profile.education_level || null } } : index === 1 ? { profile: { interests: profile.interests, skills: profile.skills } } : index === 2 ? { constraints: { ...constraints, ...(profile.education_level ? { education_level: profile.education_level } : {}) } } : null
  const save = async (nextStep?: number) => {
    const body = stepFields(step)
    setBusy(true); setError('')
    try { if (body) await twualApi.updateOnboarding('', body as Parameters<typeof twualApi.updateOnboarding>[1]); if (nextStep !== undefined) setStep(nextStep); else onComplete() } catch (reason) { setError(errorMessage(reason, 'Could not save your profile')) } finally { setBusy(false) }
  }
  const submit = (event: FormEvent) => { event.preventDefault(); if (step === 1 && !profile.interests.length) return setError('Choose at least one thing you would move for.'); void save(step < 3 ? step + 1 : undefined) }
  const needle = tagSearch.trim().toLowerCase()
  const fields = taxonomy.interest_fields.map(field => ({ ...field, tags: field.tags.filter(tag => !needle || tag.label.toLowerCase().includes(needle) || field.label.toLowerCase().includes(needle)) })).filter(field => field.tags.length)
  const percent = Math.round(((step + 1) / 4) * 100)
  return <main className="onboarding-shell"><header className="onboarding-top"><a className="wordmark" href="/"><span className="mark">t</span> twual</a><button className="quiet-button" onClick={onSignOut}>Sign out</button></header><section className="onboarding-card"><div className="onboarding-progress" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label="Onboarding progress"><span>RUNNER ONBOARDING · STEP {step + 1} OF 4</span><strong>{percent}%</strong><div><i style={{ width: `${percent}%` }} /></div></div><form onSubmit={submit}>
    {step === 0 && <div className="onboarding-step"><p className="kicker">01 · START WITH YOU</p><h1>Build a Line that<br /><em>knows your direction.</em></h1><p className="onboarding-lead">A little context helps Twual filter the noise. You can edit this any time.</p>
      <label>Nationality<select value={profile.nationality} onChange={event => setProfile({ ...profile, nationality: event.target.value })} required><option value="" disabled>Select your nationality</option>{nationalities.map(value => <option key={value}>{value}</option>)}</select></label>
      <label>Where are you based?<select value={profile.location} onChange={event => setProfile({ ...profile, location: event.target.value })} required><option value="" disabled>Select a state or scope</option>{!locationKnown && <option>{profile.location}</option>}<optgroup label="Nigerian states">{taxonomy.locations.filter(item => item.kind === 'state').map(item => <option key={item.slug}>{item.label}</option>)}</optgroup><optgroup label="Wider">{taxonomy.locations.filter(item => item.kind === 'scope').map(item => <option key={item.slug}>{item.label}</option>)}</optgroup></select></label>
      <fieldset className="chip-field"><legend>Where are you right now?</legend><div className="chip-row">{taxonomy.career_stages.map(stage => <Chip key={stage.slug} selected={profile.career_stage === stage.slug} onClick={() => setProfile({ ...profile, career_stage: stage.slug })}>{stage.label}</Chip>)}</div></fieldset>
      <label>Highest education (optional)<select value={profile.education_level} onChange={event => setProfile({ ...profile, education_level: event.target.value })}><option value="">Prefer not to say</option>{taxonomy.education_levels.map(item => <option key={item.slug} value={item.slug}>{item.label}</option>)}</select></label></div>}
    {step === 1 && <div className="onboarding-step"><p className="kicker">02 · YOUR INTERESTS</p><h1>What would you<br /><em>move for?</em></h1><p className="onboarding-lead">Pick opportunity types and topics. Your Line will stay open to discovery.</p>
      <fieldset className="chip-field"><legend>Opportunity types · {profile.interests.filter(slug => categorySlugs.has(slug)).length} chosen</legend><div className="chip-row">{taxonomy.categories.map(item => <Chip key={item.slug} title={item.description} selected={profile.interests.includes(item.slug)} onClick={() => toggleInterest(item.slug)}>{item.label}</Chip>)}</div></fieldset>
      <fieldset className="chip-field"><legend>Topics · {profile.interests.filter(slug => !categorySlugs.has(slug)).length} chosen</legend><input className="tag-search" type="search" value={tagSearch} onChange={event => setTagSearch(event.target.value)} placeholder="Search topics, e.g. data, health, climate" aria-label="Search topics" />{fields.map(field => <div className="tag-group" key={field.slug}><small>{field.label}</small><div className="chip-row">{field.tags.map(tag => <Chip key={tag.slug} selected={profile.interests.includes(tag.slug)} onClick={() => toggleInterest(tag.slug)}>{tag.label}</Chip>)}</div></div>)}{!fields.length && <p className="cv-hint">No topics match “{tagSearch}”.</p>}</fieldset>
      <fieldset className="chip-field"><legend>Skills</legend><div className="chip-row">{profile.skills.map(skill => <button type="button" className="chip selected" key={skill} onClick={() => setProfile(current => ({ ...current, skills: current.skills.filter(value => value !== skill) }))} aria-label={`Remove ${skill}`}>{skill}<span aria-hidden="true">×</span></button>)}</div><input value={skillInput} onChange={event => { if (event.target.value.includes(',')) addSkill(event.target.value); else setSkillInput(event.target.value) }} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); addSkill(skillInput) } }} onBlur={() => addSkill(skillInput)} placeholder="Type a skill and press Enter, e.g. Python" aria-label="Add a skill" maxLength={60} /></fieldset></div>}
    {step === 2 && <div className="onboarding-step"><p className="kicker">03 · YOUR CONSTRAINTS</p><h1>Make the fit<br /><em>more honest.</em></h1><p className="onboarding-lead">These preferences help us explain relevance. They never reduce your access to opportunities.</p><label>Preferred locations<input value={String(constraints.preferred_locations || '')} onChange={event => setConstraints({ ...constraints, preferred_locations: event.target.value })} placeholder="e.g. Nigeria, remote, Africa" maxLength={200} /></label><label className="check-row"><input type="checkbox" checked={Boolean(constraints.open_to_relocation)} onChange={event => setConstraints({ ...constraints, open_to_relocation: event.target.checked })} /><span>I am open to relocation</span></label><label className="check-row"><input type="checkbox" checked={Boolean(constraints.needs_funding)} onChange={event => setConstraints({ ...constraints, needs_funding: event.target.checked })} /><span>Funding or a stipend is important to me</span></label><label>Accessibility needs<textarea rows={3} maxLength={1000} value={String(constraints.accessibility_needs || '')} onChange={event => setConstraints({ ...constraints, accessibility_needs: event.target.value })} placeholder="Anything you want Twual to consider?" /></label></div>}
    {step === 3 && <div className="onboarding-step"><p className="kicker">04 · OPTIONAL CV</p><h1>Bring your CV,<br /><em>or start fresh.</em></h1><p className="onboarding-lead">Upload a PDF or DOCX and Twual will suggest skills, interests and your stage. Nothing is added until you confirm it. Your CV is stored privately and never shared with Sources.</p><CvStep taxonomy={taxonomy} resume={state.latest_resume} onApplied={next => setProfile(current => ({ ...current, skills: next.skills, interests: next.interests, career_stage: next.career_stage || current.career_stage, education_level: next.education_level || current.education_level }))} /></div>}
    {error && <p className="form-error" role="alert">{error}</p>}<div className="onboarding-actions">{step > 0 && <button type="button" className="button button-outline" onClick={() => setStep(step - 1)} disabled={busy}>Back</button>}<button className="button button-dark" disabled={busy || (step === 0 && (!profile.career_stage || !profile.location)) || (step === 1 && !profile.interests.length)}>{busy ? 'Saving…' : step === 3 ? 'Open my Line ↗' : 'Continue ↗'}</button></div>
  </form></section><p className="onboarding-foot">Your profile is private to you. Twual uses it to explain your Line, not to sell access to it.</p></main>
}

function TrailView({ trail, onUpdate }: { trail: Move[]; onUpdate: (move: Move) => void }) {
  const [open, setOpen] = useState<Record<string, MoveStep[] | 'loading' | 'error'>>({})
  const toggle = async (id: string) => { if (open[id]) return setOpen(current => { const next = { ...current }; delete next[id]; return next }); setOpen(current => ({ ...current, [id]: 'loading' })); try { const steps = await runnerApi.trailHistory(id); setOpen(current => ({ ...current, [id]: steps })) } catch { setOpen(current => ({ ...current, [id]: 'error' })) } }
  if (!trail.length) return <div className="runner-empty rich-empty"><span className="empty-orbit">t</span><h2>Your Trail starts with one Move.</h2><p>Use “Move” on any opportunity to plan it, mark it started or submitted, and keep notes. Every step is kept here.</p><a className="button button-dark" href="/app">Browse The Line ↗</a></div>
  return <div className="pipeline-board">{moveStatuses.map((status, index) => { const moves = trail.filter(item => item.status === status); return <section className="pipeline-column" key={status} aria-label={`${capitalise(status)}: ${moves.length}`}><header><span>0{index + 1}</span><h2>{status}</h2><b>{moves.length}</b></header>{moves.map(item => { const history = open[item.opportunity_id]; return <article className="pipeline-item" key={item.id}><p>{item.opportunity?.category || 'Opportunity'}{item.opportunity?.deadline ? ` · ${deadlineLabel(item.opportunity.deadline)}` : ''}</p><h3>{item.opportunity?.title || 'Opportunity'}</h3><small>{item.notes || 'No next action added.'}</small>{item.updated_at && <small>Updated {dateTime(item.updated_at)}</small>}<div className="pipeline-actions"><button onClick={() => onUpdate(item)}>Update ↗</button><button onClick={() => void toggle(item.opportunity_id)} aria-expanded={Boolean(history)}>{history ? 'Hide history' : 'History'}</button></div>{history === 'loading' ? <small>Loading…</small> : history === 'error' ? <small>Could not load history.</small> : history ? <TrailTimeline steps={history} /> : null}</article> })}</section> })}</div>
}

function SettingsView({ me, onboarding, labels, onSignOut, onPasswordChanged }: { me: MeResponse | null; onboarding: OnboardingState | null; labels: ReturnType<typeof useLabels>; onSignOut: () => void; onPasswordChanged: () => void }) {
  const profile = me?.profile
  const [current, setCurrent] = useState(''); const [next, setNext] = useState(''); const [confirm, setConfirm] = useState(''); const [passwordState, setPasswordState] = useState(''); const [busy, setBusy] = useState(''); const [error, setError] = useState(''); const [deleting, setDeleting] = useState(false); const [confirmText, setConfirmText] = useState('')
  const emailPasswordLink = async () => { if (!me?.email) return; setPasswordState(''); setError(''); setBusy('password'); try { await runnerApi.requestPasswordReset(me.email); setPasswordState(`We sent a link to ${me.email}. It expires in an hour.`) } catch (reason) { setError(errorMessage(reason, 'Could not send the link')) } finally { setBusy('') } }
  const changePassword = async (event: FormEvent) => { event.preventDefault(); setPasswordState(''); setError(''); if (next !== confirm) return setError('The new passwords do not match.'); setBusy('password'); try { const tokens = await runnerApi.changePassword({ current_password: me?.has_password === false ? undefined : current, new_password: next }); session.set({ access_token: tokens.access_token, refresh_token: tokens.refresh_token }); setCurrent(''); setNext(''); setConfirm(''); setPasswordState('Password updated. Other devices were signed out.'); onPasswordChanged() } catch (reason) { setError(errorMessage(reason, 'Could not change your password')) } finally { setBusy('') } }
  const exportData = async () => { setBusy('export'); setError(''); try { downloadJson(`twual-data-${new Date().toISOString().slice(0, 10)}.json`, await runnerApi.exportData()) } catch (reason) { setError(errorMessage(reason, 'Could not export your data')) } finally { setBusy('') } }
  const deleteAccount = async () => { setBusy('delete'); setError(''); try { await runnerApi.deleteAccount(); session.clear(); navigate('/', true) } catch (reason) { setError(errorMessage(reason, 'Could not delete your account')); setBusy('') } }
  return <div className="settings-panel">
    {error && <p className="form-error" role="alert">{error}</p>}
    <section className="settings-section"><div><p className="kicker">PROFILE</p><h2>{me?.full_name}</h2><p>{me?.email} · {me?.email_verified ? 'verified' : 'not verified yet'}</p></div><div className="profile-facts"><div><small>COMPLETION</small><strong>{profile?.completion_percent || 0}%{onboarding?.missing_fields.length ? ` · needs ${onboarding.missing_fields.map(friendlyField).join(', ')}` : ''}</strong></div><div><small>BASED IN</small><strong>{profile?.location || 'Not added'}</strong></div><div><small>STAGE</small><strong>{labels.stage(profile?.career_stage) || 'Not added'}{profile?.education_level ? ` · ${labels.education(profile.education_level)}` : ''}</strong></div><div><small>INTERESTS</small><strong>{profile?.interests?.map(labels.interest).join(' · ') || 'Not added'}</strong></div><div><small>SKILLS</small><strong>{profile?.skills?.join(' · ') || 'Not added'}</strong></div></div><a className="button button-dark" href="/app/onboarding">Edit my profile ↗</a></section>
    <section className="settings-section"><div><p className="kicker">PLAN AND EMAIL</p><h2>Your plan and inbox</h2><p>Manage Twual Pro and choose which emails you get.</p></div><div className="settings-links"><a className="button button-outline" href="/app/billing">Plan and billing ↗</a><a className="button button-outline" href="/settings/notifications">Email preferences ↗</a></div></section>
    <section className="settings-section"><div><p className="kicker">SECURITY</p><h2>{me?.has_password === false ? 'Set a password' : 'Change password'}</h2><p>{me?.has_password === false ? 'You sign in with Google. We will email you a secure link to add a password, so you can also sign in with email.' : 'Changing your password signs out your other devices.'}</p></div>{me?.has_password === false ? <div className="settings-form"><button type="button" className="button button-dark" disabled={busy === 'password'} onClick={() => void emailPasswordLink()}>{busy === 'password' ? 'Sending…' : 'Email me a link to set a password'}</button>{passwordState && <p className="auth-notice" role="status">{passwordState}</p>}</div> : <form className="settings-form" onSubmit={changePassword}><label>Current password<input type="password" required autoComplete="current-password" value={current} onChange={event => setCurrent(event.target.value)} /></label><label>New password<input type="password" required minLength={8} maxLength={128} autoComplete="new-password" value={next} onChange={event => setNext(event.target.value)} /></label><label>Confirm new password<input type="password" required minLength={8} maxLength={128} autoComplete="new-password" value={confirm} onChange={event => setConfirm(event.target.value)} /></label><button className="button button-dark" disabled={busy === 'password'}>{busy === 'password' ? 'Saving…' : 'Save password'}</button>{passwordState && <p className="auth-notice" role="status">{passwordState}</p>}</form>}</section>
    <section className="settings-section"><div><p className="kicker">YOUR DATA</p><h2>Take it with you</h2><p>Download your profile, CV facts, Locker and Trail as JSON.</p></div><button className="button button-outline" onClick={() => void exportData()} disabled={busy === 'export'}>{busy === 'export' ? 'Preparing…' : 'Download my data'}</button></section>
    <section className="settings-section danger"><div><p className="kicker">DANGER ZONE</p><h2>Delete account</h2><p>This removes your profile, CVs, Locker, Trail and preferences. Payment records required by law are kept without your personal details.</p></div><button className="button button-outline danger-button" onClick={() => setDeleting(true)}>Delete my account</button></section>
    <button className="text-link" onClick={onSignOut}>Sign out of Twual</button>
    {deleting && <Dialog label="Delete account" onClose={() => setDeleting(false)}><p className="kicker">DELETE ACCOUNT</p><h2 id="dialog-title">This cannot<br /><em>be undone.</em></h2><p>Type <strong>DELETE MY ACCOUNT</strong> to confirm.</p><label>Confirmation<input value={confirmText} onChange={event => setConfirmText(event.target.value)} autoComplete="off" /></label><button className="button button-dark danger-button" disabled={confirmText !== 'DELETE MY ACCOUNT' || busy === 'delete'} onClick={() => void deleteAccount()}>{busy === 'delete' ? 'Deleting…' : 'Delete everything'}</button></Dialog>}
  </div>
}

type View = 'line' | 'locker' | 'trail' | 'settings' | 'billing'
const viewFor = (pathname: string): View => pathname.startsWith('/app/locker') ? 'locker' : pathname.startsWith('/app/trail') ? 'trail' : pathname.startsWith('/app/settings') ? 'settings' : pathname === '/app/billing' ? 'billing' : 'line'
const headings: Record<View, [string, ReactNode]> = {
  line: ['YOUR PERSONALISED FEED', <>Your Line.<br /><em>Make a move.</em></>],
  locker: ['SAVED FOR LATER', <>Your Locker.<br /><em>Still possible.</em></>],
  trail: ['DISCOVERY TO OUTCOME', <>Every move<br /><em>counts.</em></>],
  settings: ['YOUR ACCOUNT', <>Your context.<br /><em>Your control.</em></>],
  billing: ['YOUR TWUAL PLAN', <>Keep moving.<br /><em>Stay in control.</em></>],
}

function RunnerApp() {
  const pathname = usePathname(); const query = new URLSearchParams(window.location.search)
  const [signedIn, setSignedIn] = useState(() => Boolean(session.access()))
  const [me, setMe] = useState<MeResponse | null>(null); const [onboarding, setOnboarding] = useState<OnboardingState | null>(null); const [taxonomy, setTaxonomy] = useState<Taxonomy | null>(null)
  const [items, setItems] = useState<LineItem[]>([]); const [quota, setQuota] = useState<Quota | null>(null); const [nextOffset, setNextOffset] = useState<number | null>(null); const [locker, setLocker] = useState<Opportunity[]>([]); const [trail, setTrail] = useState<Move[]>([])
  const [search, setSearch] = useState(''); const [category, setCategory] = useState(() => query.get('category') || 'all'); const [sort, setSort] = useState('best_fit'); const [lockedOnly, setLockedOnly] = useState(false)
  const [booting, setBooting] = useState(true); const [loading, setLoading] = useState(false); const [error, setError] = useState(''); const [lineError, setLineError] = useState('')
  const [moveTarget, setMoveTarget] = useState<{ id: string; title: string } | null>(null); const [detailId, setDetailId] = useState<string | null>(() => query.get('open'))
  const sentinel = useRef<HTMLDivElement>(null); const loadingRef = useRef(false)
  const view = viewFor(pathname); const labels = useLabels(taxonomy)
  useEffect(() => session.subscribe(tokens => setSignedIn(Boolean(tokens))), [])
  useEffect(() => { const onRejection = (event: PromiseRejectionEvent) => { event.preventDefault(); setError(errorMessage(event.reason, 'Something did not load. Please try again.')) }; window.addEventListener('unhandledrejection', onRejection); return () => window.removeEventListener('unhandledrejection', onRejection) }, [])
  useEffect(() => { setPageMeta(`${view === 'line' ? 'The Line' : capitalise(view)} · Twual`, 'Your matched opportunities, Locker and Trail on Twual.') }, [view])

  const loadBase = useCallback(async () => {
    setBooting(true); setError('')
    try { const [nextMe, nextOnboarding, nextTaxonomy, nextTrail] = await Promise.all([twualApi.getProfile(''), twualApi.getOnboarding(''), runnerApi.taxonomy(), twualApi.getTrail('')]); setMe(nextMe); setOnboarding(nextOnboarding); setTaxonomy(nextTaxonomy); setTrail(nextTrail) } catch (reason) { if (!(reason instanceof ApiError && reason.status === 401)) setError(errorMessage(reason, 'Could not open your Twual space')) } finally { setBooting(false) }
  }, [])
  useEffect(() => { if (signedIn) void loadBase(); else { setMe(null); setOnboarding(null); setItems([]) } }, [signedIn])

  const loadLine = useCallback(async (offset = 0) => {
    if (loadingRef.current) return
    loadingRef.current = true; setLoading(true); setLineError('')
    try { const page = await twualApi.getLine('', { search: search.trim() || undefined, category: category !== 'all' ? category : undefined, sort, locked_only: lockedOnly || undefined, offset, limit: PAGE }); setItems(current => offset ? [...current, ...page.items.filter(item => !current.some(existing => existing.id === item.id))] : page.items); setQuota(page.quota); setNextOffset(page.next_offset) } catch (reason) { setLineError(errorMessage(reason, 'Could not load your Line')) } finally { loadingRef.current = false; setLoading(false) }
  }, [search, category, sort, lockedOnly])
  const ready = signedIn && onboarding?.can_enter_line
  useEffect(() => { if (ready && view === 'line') void loadLine(0) }, [ready, view, category, sort, lockedOnly])
  useEffect(() => { if (ready && view === 'locker') twualApi.getLocker('').then(setLocker).catch(reason => setError(errorMessage(reason, 'Could not load your Locker'))) }, [ready, view])
  useEffect(() => { if (ready && view === 'trail') twualApi.getTrail('').then(setTrail).catch(reason => setError(errorMessage(reason, 'Could not load your Trail'))) }, [ready, view])
  useEffect(() => {
    const node = sentinel.current; if (!node || nextOffset === null || !('IntersectionObserver' in window)) return
    const observer = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) void loadLine(nextOffset) }, { rootMargin: '400px' })
    observer.observe(node); return () => observer.disconnect()
  }, [nextOffset, loadLine])

  const refreshQuota = () => { void runnerApi.quota().then(setQuota).catch(noop) }
  const patchItem = (id: string, patch: Partial<Opportunity>) => {
    if (patch.status === 'hidden') { setItems(current => current.filter(item => item.id !== id)); return }
    setItems(current => current.map(item => item.id === id && !isTeaser(item) ? { ...item, ...patch } : item))
    setLocker(current => patch.is_locked === false ? current.filter(item => item.id !== id) : current.map(item => item.id === id ? { ...item, ...patch } : item))
  }
  const openMove = (item: { id: string; title: string }) => setMoveTarget(item)
  const savedMove = (move: Move) => setTrail(current => [move, ...current.filter(item => item.opportunity_id !== move.opportunity_id)])
  const closeDetail = () => { setDetailId(null); if (query.has('open')) navigate(pathname, true) }
  const signOut = async () => { try { await runnerApi.logout() } catch { /* the local session is cleared either way */ } session.clear(); navigate('/app?mode=signin', true) }

  if (!signedIn) { const mode = query.get('mode') === 'signup' ? 'signup' : 'signin'; return <AuthScreen initialMode={mode} next={safeRedirect(query.get('next'), '/app')} onAuthenticated={() => navigate(pathname, true)} /> }
  if (booting && !onboarding) return <main className="runner-loading" aria-busy="true"><span className="empty-orbit">t</span><p className="runner-status">Opening your Twual space…</p></main>
  if (error && !onboarding) return <main className="runner-crash" role="alert"><h1>We could not open Twual.</h1><p>{error}</p><button className="button button-accent" onClick={() => void loadBase()}>Try again</button></main>
  if (pathname === '/app/billing/result') return <BillingResult token="" onBack={() => navigate('/app/billing')} />
  if (onboarding && taxonomy && (pathname === '/app/onboarding' || !onboarding.can_enter_line) && view !== 'billing' && view !== 'settings') return <OnboardingWizard state={onboarding} me={me} taxonomy={taxonomy} onComplete={() => { navigate('/app', true); void loadBase() }} onSignOut={() => void signOut()} />
  const [kicker, title] = headings[view]
  const nav: [View | 'reels', string, string, ReactNode][] = [['line', '/app', 'The Line', quota?.plan === 'free' && quota.limit ? `${quota.used}/${quota.limit}` : ''], ['locker', '/app/locker', 'Locker', ''], ['trail', '/app/trail', 'Trail', trail.length || ''], ['reels', '/reels', 'Reels', '▶'], ['settings', '/app/settings', 'Settings', `${me?.profile?.completion_percent ?? 0}%`]]
  return <main className="runner-shell">
    <aside className="runner-sidebar"><a className="wordmark" href="/"><span className="mark">t</span> twual</a><p className="kicker">RUNNER SPACE</p><nav aria-label="Runner workspace">{nav.map(([key, href, label, badge]) => <a key={key} href={href} className={view === key ? 'active' : ''} aria-current={view === key ? 'page' : undefined}>{label} <span>{badge}</span></a>)}</nav><button className="runner-logout" onClick={() => void signOut()}>Sign out</button></aside>
    <section className="runner-main">
      {me && me.email_verified === false && <VerifyEmailBanner email={me.email} />}
      <header className="runner-product-header"><div><div className="runner-header-row"><p className="kicker">{kicker}</p><NotificationBell /></div><h1>{title}</h1></div>{view === 'line' && <form className="runner-search" role="search" onSubmit={event => { event.preventDefault(); void loadLine(0) }}><input aria-label="Search your Line" type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search opportunities" maxLength={120} /><button className="button button-dark">Search</button></form>}</header>
      {error && <p className="form-error runner-error" role="alert">{error} <button className="text-link" onClick={() => setError('')}>Dismiss</button></p>}
      {view === 'line' && <>
        <QuotaMeter quota={quota} />
        <div className="line-toolbar"><div className="line-filters" role="group" aria-label="Opportunity categories">{[{ slug: 'all', label: 'All' }, ...(taxonomy?.categories || [])].map(item => <button key={item.slug} className={category.toLowerCase() === item.slug || category.toLowerCase() === item.label.toLowerCase() ? 'line-filter active' : 'line-filter'} aria-pressed={category === item.slug} onClick={() => setCategory(item.slug)}>{item.label}</button>)}</div><div className="line-controls"><label>Sort<select value={sort} onChange={event => setSort(event.target.value)}><option value="best_fit">Best fit</option><option value="closing_soon">Closing soon</option><option value="least_effort">Least effort</option></select></label><label className="toggle-label"><input type="checkbox" checked={lockedOnly} onChange={event => setLockedOnly(event.target.checked)} /> Locked only</label></div></div>
        {lineError && <p className="form-error" role="alert">{lineError} <button className="text-link" onClick={() => void loadLine(0)}>Try again</button></p>}
        {!items.length && !loading && !lineError ? <div className="runner-empty rich-empty"><span className="empty-orbit">t</span><h2>Your Line is quiet for now.</h2><p>Try another category or search. New verified opportunities appear here as Sources publish them.</p>{category !== 'all' && <button className="button button-dark" onClick={() => setCategory('all')}>Show all categories</button>}</div> : <div className="line-feed">{items.map(item => isTeaser(item) ? <TeaserCard key={item.id} teaser={item} /> : <OpportunityCard key={item.id} opportunity={item} onChanged={patch => patchItem(item.id, patch)} onMove={openMove} onOpen={setDetailId} onQuota={refreshQuota} />)}</div>}
        <div className="line-after" ref={sentinel}>{nextOffset !== null ? <button className="button button-outline" onClick={() => void loadLine(nextOffset)} disabled={loading}>{loading ? 'Loading…' : 'Load more ↗'}</button> : items.length > 0 && <span>You are caught up.</span>}{loading && !items.length && <span className="runner-status" aria-busy="true">Loading your Line…</span>}</div>
      </>}
      {view === 'locker' && <div className="workspace-panel"><div className="panel-intro"><p>Lock an opportunity from The Line and it stays here while you make your next move.</p><span>{locker.length} saved</span></div>{locker.length ? <div className="line-feed">{locker.map(item => <OpportunityCard key={item.id} opportunity={{ ...item, is_locked: true }} onChanged={patch => patchItem(item.id, patch)} onMove={openMove} onOpen={setDetailId} onQuota={refreshQuota} />)}</div> : <div className="runner-empty"><h2>Your Locker starts with one good possibility.</h2><p>Save opportunities you want to return to. They stay yours until you unlock them.</p><a className="button button-dark" href="/app">Browse The Line ↗</a></div>}</div>}
      {view === 'trail' && <TrailView trail={trail} onUpdate={move => openMove({ id: move.opportunity_id, title: move.opportunity?.title || 'this opportunity' })} />}
      {view === 'settings' && <SettingsView me={me} onboarding={onboarding} labels={labels} onSignOut={() => void signOut()} onPasswordChanged={() => void loadBase()} />}
      {view === 'billing' && <BillingPanel token="" onBack={() => navigate('/app')} />}
    </section>
    {moveTarget && <MovePanel opportunityId={moveTarget.id} title={moveTarget.title} current={trail.find(item => item.opportunity_id === moveTarget.id)} onClose={() => setMoveTarget(null)} onSaved={savedMove} onQuota={refreshQuota} />}
    {detailId && <OpportunityDetails id={detailId} onClose={closeDetail} onMove={item => { closeDetail(); openMove(item) }} onChanged={item => patchItem(item.id, { is_locked: item.is_locked })} onQuota={refreshQuota} />}
  </main>
}

export default function RunnerExperience() { return <RunnerErrorBoundary><RunnerApp /></RunnerErrorBoundary> }
