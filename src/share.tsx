// Workstream F owns this file: the share button/menu, and logged-out views of shared opportunities and reels.
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { ApiError, twualApi } from './lib/api'
import { publicApi, type PublicOpportunity } from './lib/api/public'
import type { Reel } from './lib/api/reels'
import { errorMessage, setPageMeta } from './lib/api/runner'
import { shareApi, type ShareChannel, type ShareTargetType } from './lib/api/share'
import { navigate } from './lib/router'
import { session } from './lib/session'
import { ReelPlayer } from './reels'
import { billingApi } from './lib/api/billing'
import { UpgradeSheet } from './upgrade'
import './styles/share.css'

const prefersNativeShare = () => typeof navigator.share === 'function' && window.matchMedia?.('(pointer: coarse)').matches

/** Share anything public. Mobile: the native share sheet. Desktop: copy link, WhatsApp, X, LinkedIn, Email. */
export function ShareButton({ targetType, targetId, title, fallbackPath, className = 'button button-outline', label = 'Share', compact = false }: { targetType: ShareTargetType; targetId: string; title: string; fallbackPath?: string | null; className?: string; label?: string; compact?: boolean }) {
  const [open, setOpen] = useState(false); const [url, setUrl] = useState(''); const [toast, setToast] = useState(''); const wrapper = useRef<HTMLDivElement>(null)
  const fallback = fallbackPath ? `${window.location.origin}${fallbackPath}` : window.location.href
  const linkFor = async (channel: ShareChannel) => { try { return (await shareApi.create(targetType, targetId, channel)).url } catch { return fallback } }
  const flash = (message: string) => { setToast(message); window.setTimeout(() => setToast(''), 2200) }
  useEffect(() => {
    if (!open) return
    const close = (event: MouseEvent | KeyboardEvent) => { if (event instanceof KeyboardEvent ? event.key === 'Escape' : !wrapper.current?.contains(event.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', close); document.addEventListener('keydown', close)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', close) }
  }, [open])
  const start = async () => {
    if (prefersNativeShare()) {
      const link = await linkFor('native')
      try { await navigator.share({ title, text: title, url: link }) } catch (error) { if ((error as Error)?.name !== 'AbortError') { try { await navigator.clipboard.writeText(link); flash('Link copied') } catch { flash('Could not share this link') } } }
      return
    }
    setOpen(current => !current)
    if (!url) setUrl(await linkFor('copy'))
  }
  const copy = async () => { try { await navigator.clipboard.writeText(url || await linkFor('copy')); flash('Copied') } catch { flash('Copy failed. Select the link and copy it.') } setOpen(false) }
  const openChannel = async (channel: ShareChannel, build: (link: string) => string) => {
    const popup = channel === 'email' ? null : window.open('', '_blank') // opened inside the click so it is not blocked
    const link = await linkFor(channel); const target = build(link)
    if (popup) { popup.opener = null; popup.location.href = target } else window.location.href = target
    setOpen(false)
  }
  const text = encodeURIComponent(title)
  return <div className={`share-control ${compact ? 'share-compact' : ''}`} ref={wrapper}>
    <button type="button" className={className} aria-haspopup={prefersNativeShare() ? undefined : 'menu'} aria-expanded={open} onClick={() => void start()} aria-label={compact ? `Share ${title}` : undefined}>{compact ? <span aria-hidden="true">↗</span> : label}</button>
    {open && <div className="share-menu" role="menu">
      <input className="share-url" readOnly value={url || 'Preparing link…'} aria-label="Share link" onFocus={event => event.currentTarget.select()} />
      <button role="menuitem" onClick={() => void copy()}>Copy link</button>
      <button role="menuitem" onClick={() => void openChannel('whatsapp', link => `https://wa.me/?text=${text}%20${encodeURIComponent(link)}`)}>WhatsApp</button>
      <button role="menuitem" onClick={() => void openChannel('x', link => `https://x.com/intent/post?text=${text}&url=${encodeURIComponent(link)}`)}>X</button>
      <button role="menuitem" onClick={() => void openChannel('linkedin', link => `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(link)}`)}>LinkedIn</button>
      <button role="menuitem" onClick={() => void openChannel('email', link => `mailto:?subject=${text}&body=${encodeURIComponent(`${title}\n\n${link}`)}`)}>Email</button>
    </div>}
    <span className={`share-toast ${toast ? 'visible' : ''}`} role="status" aria-live="polite">{toast}</span>
  </div>
}

function PublicTop() { return <header className="public-top"><a className="wordmark" href="/"><span className="mark">t</span> twual</a>{session.access() ? <a className="button button-small button-dark" href="/app">Open my Line ↗</a> : <a className="button button-small button-accent" href="/app?mode=signup">Join free ↗</a>}</header> }

function PublicState({ title, body, action }: { title: string; body: string; action?: ReactNode }) { return <main className="public-page"><PublicTop /><section className="public-state"><span className="empty-orbit">t</span><h1>{title}</h1><p>{body}</p>{action}</section></main> }

function deadlineText(value: string | null) {
  if (!value) return 'Open until filled'
  const date = new Date(value); const days = Math.ceil((date.getTime() - Date.now()) / 86400000)
  const label = date.toLocaleDateString('en-NG', { day: 'numeric', month: 'long', year: 'numeric' })
  return days <= 0 ? `Closed ${label}` : `Closes ${label} · ${days} day${days === 1 ? '' : 's'} left`
}

export function SharedOpportunityPage({ code }: { code: string }) {
  const [item, setItem] = useState<PublicOpportunity | null>(null); const [state, setState] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading'); const [error, setError] = useState(''); const [saved, setSaved] = useState(''); const [busy, setBusy] = useState(false)
  const load = async () => { setState('loading'); try { const next = await publicApi.opportunity(code); setItem(next); setState('ready'); setPageMeta(`${next.title} · Twual`, `${next.organisation?.name || next.source?.name || 'Twual'}: ${next.summary.slice(0, 150)}`) } catch (reason) { if (reason instanceof ApiError && reason.status === 404) { setState('missing'); setPageMeta('Opportunity not found · Twual', 'This opportunity is no longer available on Twual.') } else { setError(errorMessage(reason, 'Could not load this opportunity')); setState('error') } } }
  useEffect(() => { void load() }, [code])
  const save = async () => {
    if (!item) return
    if (!session.access()) return navigate(`/app?mode=signup&next=${encodeURIComponent(`/o/${code}`)}`)
    setBusy(true); setSaved('')
    try { await twualApi.lock('', item.id); setSaved('Saved to your Locker ✓') } catch (reason) { setSaved(reason instanceof ApiError && reason.status === 402 ? 'You have reached today\'s free limit. Twual Pro (from ₦999 or $0.99 a month) saves without limits.' : errorMessage(reason, 'Could not save this opportunity')) } finally { setBusy(false) }
  }
  if (state === 'loading') return <main className="public-page"><PublicTop /><section className="public-state" aria-busy="true"><p className="runner-status">Loading opportunity…</p></section></main>
  if (state === 'missing') return <PublicState title="This opportunity has moved on." body="It may have closed or been taken down. There are more verified opportunities waiting on Twual." action={<a className="button button-accent" href="/app?mode=signup">See open opportunities ↗</a>} />
  if (state === 'error' || !item) return <PublicState title="We could not load this page." body={error} action={<button className="button button-dark" onClick={() => void load()}>Try again</button>} />
  const org = item.organisation; const more = session.access() ? `/app?category=${encodeURIComponent(item.category)}` : `/app?mode=signup&next=${encodeURIComponent('/app')}`
  const eligibility = typeof item.eligibility?.summary === 'string' ? item.eligibility.summary : ''
  return <main className="public-page"><PublicTop /><article className="public-opportunity">
    <div className="public-org">{org?.logo_url ? <img src={org.logo_url} alt="" /> : <span className="source-avatar">{(org?.name || item.source?.name || 'T').slice(0, 2).toUpperCase()}</span>}<div>{org?.slug ? <a href={`/orgs/${org.slug}`}><strong>{org.name}</strong></a> : <strong>{org?.name || item.source?.name || 'Twual Source'}</strong>}{org?.verified ? <span className="verified-badge">✓ Verified Source</span> : <small>{item.verification_label}</small>}</div></div>
    <p className="kicker">{item.category.toUpperCase()} · {item.location.toUpperCase()}</p>
    <h1>{item.title}</h1>
    <p className={`public-deadline ${item.deadline_status === 'closing_soon' ? 'soon' : ''}`}>{deadlineText(item.deadline)}</p>
    <p className="public-summary">{item.summary}</p>
    {item.benefits?.length > 0 && <section className="public-section"><h2>What you get</h2><ul>{item.benefits.map(benefit => <li key={benefit}>{benefit}</li>)}</ul></section>}
    {eligibility && <section className="public-section"><h2>Who can apply</h2><p>{eligibility}</p></section>}
    <div className="public-actions"><a className="button button-accent" href={item.application_url} target="_blank" rel="noopener noreferrer">Apply on official site ↗</a><button className="button button-dark" onClick={() => void save()} disabled={busy}>{busy ? 'Saving…' : 'Save to your Locker'}</button><ShareButton targetType="opportunity" targetId={item.id} title={item.title} fallbackPath={`/o/${code}`} /></div>
    {saved && <p className="public-note" role="status">{saved}</p>}
    <p className="public-pledge">No listing on Twual should ever ask you to pay to apply. <a href="/trust">How we verify ↗</a></p>
    <MoreLikeThis category={item.category} more={more} />
  </article></main>
}

export function SharedReelPage({ code }: { code: string }) {
  const [reel, setReel] = useState<Reel | null>(null); const [state, setState] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading'); const [error, setError] = useState('')
  const load = async () => { setState('loading'); try { const next = await publicApi.reel(code); setReel(next); setState('ready'); setPageMeta(`${next.title} · Twual Reels`, next.caption || `${next.organisation?.name || 'Twual'} on Twual Reels`) } catch (reason) { if (reason instanceof ApiError && reason.status === 404) { setState('missing'); setPageMeta('Reel not found · Twual', 'This reel is no longer available on Twual.') } else { setError(errorMessage(reason, 'Could not load this reel')); setState('error') } } }
  useEffect(() => { void load() }, [code])
  if (state === 'loading') return <main className="public-page public-dark"><section className="public-state" aria-busy="true"><p className="runner-status">Loading reel…</p></section></main>
  if (state === 'missing') return <PublicState title="This reel is no longer here." body="It may have been removed by its organisation." action={<a className="button button-accent" href="/reels">Watch more reels ↗</a>} />
  if (state === 'error' || !reel) return <PublicState title="We could not load this reel." body={error} action={<button className="button button-dark" onClick={() => void load()}>Try again</button>} />
  if (reel.requires_sign_in) return <ReelSignInGate next={`/r/${code}`} reel={reel} />
  return <ReelPlayer reel={reel} standalone />
}

/** Reels are for signed-in Runners: logged out, show what the reel is and ask them to join. */
export function ReelSignInGate({ next, reel }: { next: string; reel?: Reel }) {
  const target = encodeURIComponent(next)
  return <main className="reel-gate" style={reel?.thumbnail_url ? { ['--reel-poster' as string]: `url("${reel.thumbnail_url.replace(/"/g, '%22')}")` } : undefined}>
    <div className="reel-gate-poster" aria-hidden="true" />
    <a className="reel-gate-home wordmark" href="/" aria-label="Twual home"><span className="mark">t</span> twual</a>
    <section className="reel-gate-card" aria-labelledby="reel-gate-title">
      <p className="kicker">TWUAL REELS</p>
      {reel ? <><p className="reel-gate-org">{reel.organisation?.name || 'Twual'}{reel.organisation?.verified ? ' ✓' : ''}</p><h1 id="reel-gate-title">{reel.title}</h1></> : <h1 id="reel-gate-title">Short stories from the people behind the opportunities.</h1>}
      <p className="reel-gate-copy">Reels are for Twual Runners. Create a free account to watch, swipe through more, and open the opportunity behind each one.</p>
      <div className="reel-gate-actions"><a className="button button-accent" href={`/app?mode=signup&next=${target}`}>Create a free account ↗</a><a className="button reel-gate-signin" href={`/app?mode=signin&next=${target}`}>Sign in</a></div>
    </section>
  </main>
}

export function ShareLinkResolver({ code }: { code: string }) {
  const [state, setState] = useState<'loading' | 'missing' | 'error'>('loading')
  useEffect(() => {
    let active = true
    setPageMeta('Opening shared link · Twual')
    shareApi.resolve(code).then(result => {
      if (!active) return
      const target = new URL(result.target_url, window.location.origin)
      navigate(`${target.pathname}${target.search}`, true) // only the path: never leave the site
    }).catch(reason => { if (active) setState(reason instanceof ApiError && reason.status === 404 ? 'missing' : 'error') })
    return () => { active = false }
  }, [code])
  if (state === 'missing') return <PublicState title="This link has expired." body="What it pointed to is no longer public on Twual." action={<a className="button button-accent" href="/">Go to Twual ↗</a>} />
  if (state === 'error') return <PublicState title="We could not open this link." body="Check your connection and try again." action={<button className="button button-dark" onClick={() => window.location.reload()}>Try again</button>} />
  return <main className="public-page"><section className="public-state" aria-busy="true"><p className="runner-status">Opening…</p></section></main>
}

/** Below a shared opportunity: locked cards for "more like this". Reaching them opens the upgrade
 *  popup once per page view (for visitors and free Runners; Pro Runners just get the link). */
function MoreLikeThis({ category, more }: { category: string; more: string }) {
  const signedIn = Boolean(session.access())
  const [pro, setPro] = useState(false); const [open, setOpen] = useState(false)
  const shown = useRef(false); const sentinel = useRef<HTMLDivElement>(null)
  useEffect(() => { if (signedIn) billingApi.getQuota('').then(quota => setPro(quota.plan === 'pro')).catch(() => undefined) }, [signedIn])
  useEffect(() => {
    const node = sentinel.current; if (!node || pro || !('IntersectionObserver' in window)) return
    const observer = new IntersectionObserver(entries => { if (!shown.current && entries.some(entry => entry.isIntersecting)) { shown.current = true; setOpen(true); observer.disconnect() } }, { threshold: 0.35 })
    observer.observe(node); return () => observer.disconnect()
  }, [pro])
  if (pro) return <a className="text-link public-more" href={more}>See more opportunities like this ↗</a>
  const label = category.toLowerCase()
  return <section className="public-locked" aria-labelledby="public-locked-title">
    <h2 id="public-locked-title">More {label} opportunities like this</h2>
    <div className="public-locked-grid" ref={sentinel} aria-hidden="true">{[0, 1, 2].map(index => <div className="public-locked-card" key={index}><i /><i /><i /><i /><span>🔒 ON TWUAL</span></div>)}</div>
    <div className="public-locked-cta"><button type="button" className="button button-dark" onClick={() => setOpen(true)}>See more like this ↗</button></div>
    {open && <UpgradeSheet reason="shared" signedIn={signedIn} next={signedIn ? more : '/app'} onClose={() => setOpen(false)} />}
  </section>
}
