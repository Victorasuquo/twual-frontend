// Public organisation profile at /orgs/:slug (workstream G). Works logged out.
import { useCallback, useEffect, useId, useState } from 'react'
import { ApiError } from './lib/api'
import { orgTypeLabel, orgsApi, type OrgSocialKey, type PublicOrg } from './lib/api/orgs'
import { openOpportunityPath } from './lib/api/runner'
import { session } from './lib/session'
import './styles/orgs.css'
import { AutoMore } from './lib/paging'

const SOCIAL_LABELS: Array<[OrgSocialKey, string]> = [['linkedin', 'LinkedIn'], ['x', 'X'], ['instagram', 'Instagram'], ['facebook', 'Facebook'], ['youtube', 'YouTube']]
const safeUrl = (value: string | null | undefined) => { if (!value) return null; try { const url = new URL(value); return ['http:', 'https:'].includes(url.protocol) ? url.toString() : null } catch { return null } }
const hostOf = (value: string) => { try { return new URL(value).hostname.replace(/^www\./, '') } catch { return value } }
const fmtDeadline = (value: string | null) => { if (!value) return 'Rolling deadline'; const date = new Date(value); if (Number.isNaN(date.getTime())) return 'Rolling deadline'; const days = Math.ceil((date.getTime() - Date.now()) / 86400000); const label = date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); return days >= 0 && days <= 14 ? `Closes ${label} · ${days === 0 ? 'today' : `${days} day${days === 1 ? '' : 's'} left`}` : `Closes ${label}` }

function setMeta(name: string, content: string, property = false) {
  const selector = property ? `meta[property="${name}"]` : `meta[name="${name}"]`
  let element = document.head.querySelector<HTMLMetaElement>(selector)
  const previous = element?.getAttribute('content') ?? null; const created = !element
  if (!element) { element = document.createElement('meta'); element.setAttribute(property ? 'property' : 'name', name); document.head.appendChild(element) }
  element.setAttribute('content', content)
  return () => { if (created) element?.remove(); else if (previous !== null) element?.setAttribute('content', previous) }
}

function VerifiedBadge() {
  const [open, setOpen] = useState(false); const id = useId()
  return <span className="orgp-verified" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}><button type="button" aria-describedby={id} aria-expanded={open} onClick={() => setOpen(value => !value)} onFocus={() => setOpen(true)} onBlur={() => setOpen(false)} onKeyDown={event => { if (event.key === 'Escape') setOpen(false) }}><span className="orgp-seal" aria-hidden="true">✓</span>Verified Source</button><span id={id} role="tooltip" className={`orgp-tooltip${open ? ' open' : ''}`}>The Twual team checked that this organisation is real and that the people posting here represent it. Its opportunities link to official application pages.</span></span>
}

function Header() {
  const signedIn = Boolean(session.access())
  return <header className="orgp-nav"><a className="wordmark" href="/" aria-label="Twual home"><span className="mark" aria-hidden="true">t</span> twual</a>{signedIn ? <a className="button button-dark button-small" href="/app">Open The Line</a> : <a className="button button-dark button-small" href="/app?mode=signin">Sign in</a>}</header>
}

function Footer() { return <footer className="orgp-footer"><span>© {new Date().getFullYear()} Twual</span><span><a href="/privacy">Privacy</a> · <a href="/trust">Trust</a> · <a href="/partners">For organisations</a></span></footer> }

export function OrgProfilePage({ slug }: { slug: string }) {
  const [org, setOrg] = useState<PublicOrg | null>(null); const [loadingMore, setLoadingMore] = useState(false)
  const [state, setState] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading'); const [error, setError] = useState(''); const [tick, setTick] = useState(0)
  useEffect(() => { let live = true; setState('loading'); orgsApi.publicProfile(slug).then(data => { if (!live) return; setOrg(data); setState('ready') }).catch(caught => { if (!live) return; if (caught instanceof ApiError && caught.status === 404) setState('missing'); else { setError(caught instanceof Error ? caught.message : 'Could not load this profile.'); setState('error') } }); return () => { live = false } }, [slug, tick])
  // The profile carries the first 20 opportunities; the next 20 load as the visitor scrolls.
  const moreOpportunities = useCallback(() => { if (!org || org.opportunities_next_offset == null || loadingMore) return; setLoadingMore(true); orgsApi.publicOpportunities(slug, org.opportunities_next_offset).then(page => setOrg(current => current ? { ...current, opportunities: [...current.opportunities, ...page.items.filter(item => !current.opportunities.some(op => op.id === item.id))], opportunities_next_offset: page.next_offset } : current)).catch(() => undefined).finally(() => setLoadingMore(false)) }, [org, slug, loadingMore])
  useEffect(() => {
    const previousTitle = document.title
    if (state === 'missing') { document.title = 'Organisation not found · Twual'; return () => { document.title = previousTitle } }
    if (state !== 'ready' || !org) return
    document.title = `${org.name} · Twual`
    const description = (org.description?.trim() || `${org.name} on Twual: ${org.opportunities_total ?? org.opportunities.length} open ${(org.opportunities_total ?? org.opportunities.length) === 1 ? 'opportunity' : 'opportunities'}${org.verified ? ' from a Verified Source' : ''}.`).slice(0, 160)
    const restore = [setMeta('description', description), setMeta('og:title', `${org.name} · Twual`, true), setMeta('og:description', description, true), ...(org.banner_url || org.logo_url ? [setMeta('og:image', (org.banner_url || org.logo_url)!, true)] : [])]
    return () => { document.title = previousTitle; restore.forEach(fn => fn()) }
  }, [state, org])

  if (state === 'loading') return <main className="orgp"><Header /><div className="orgp-skeleton" aria-busy="true" aria-label="Loading profile"><div className="orgp-banner" /><div className="orgp-skel-line" /><div className="orgp-skel-line short" /></div></main>
  if (state === 'missing') return <main className="orgp"><Header /><section className="orgp-missing"><h1>We couldn't find that organisation</h1><p>The link may be mistyped, or the organisation is no longer on Twual.</p><div className="orgp-actions"><a className="button button-dark" href="/">Go to Twual</a><a className="button button-outline" href="/partners">List your organisation</a></div></section><Footer /></main>
  if (state === 'error' || !org) return <main className="orgp"><Header /><section className="orgp-missing" role="alert"><h1>This profile did not load</h1><p>{error}</p><div className="orgp-actions"><button className="button button-dark" onClick={() => setTick(value => value + 1)}>Try again</button></div></section><Footer /></main>

  const website = safeUrl(org.website ?? org.socials?.website)
  const socials = SOCIAL_LABELS.map(([key, label]) => [label, safeUrl(org.socials?.[key])] as const).filter((entry): entry is readonly [string, string] => Boolean(entry[1]))
  const banner = safeUrl(org.banner_url)
  return <main className="orgp">
    <Header />
    <article>
      <header className="orgp-hero"><div className={`orgp-banner${banner ? '' : ' orgp-banner-fallback'}`} style={banner ? { backgroundImage: `url("${banner}")` } : undefined} role="img" aria-label={banner ? `${org.name} banner` : undefined} aria-hidden={banner ? undefined : true} />
        <div className="orgp-identity"><div className="orgp-logo">{safeUrl(org.logo_url) ? <img src={safeUrl(org.logo_url)!} alt={`${org.name} logo`} /> : <span aria-hidden="true">{org.name.charAt(0)}</span>}</div><div className="orgp-title"><h1>{org.name}</h1><p className="orgp-meta"><span>{orgTypeLabel(org.organisation_type)}</span>{org.country && <span>{org.country}</span>}{website && <a href={website} target="_blank" rel="noopener noreferrer">{hostOf(website)}</a>}</p>{org.verified && <VerifiedBadge />}</div></div>
      </header>
      <div className="orgp-body">
        <aside className="orgp-about">{org.description ? <><h2>About</h2>{org.description.split(/\n{2,}/).map((paragraph, index) => <p key={index}>{paragraph}</p>)}</> : <p className="orgp-muted">{org.name} hasn't added a description yet.</p>}{socials.length > 0 && <ul className="orgp-socials" aria-label="Social links">{socials.map(([label, url]) => <li key={label}><a href={url} target="_blank" rel="noopener noreferrer">{label}</a></li>)}</ul>}</aside>
        <div className="orgp-content">
          <section aria-labelledby="orgp-open"><div className="orgp-section-head"><h2 id="orgp-open">Open opportunities</h2><span>{org.opportunities_total ?? org.opportunities.length}</span></div>{org.opportunities.length ? <ul className="orgp-ops">{org.opportunities.map(op => <li key={op.id}><a href={openOpportunityPath(op.id, Boolean(session.access()))} className="orgp-op"><span className="orgp-op-cat">{op.category}</span><h3>{op.title}</h3><p>{op.summary}</p><span className="orgp-op-foot"><span>{op.location}</span><span className="orgp-op-deadline">{fmtDeadline(op.deadline)}</span></span></a></li>)}</ul> : <p className="orgp-empty">No open opportunities right now. Check back soon.</p>}{org.opportunities.length > 0 && <AutoMore hasMore={org.opportunities_next_offset != null} loading={loadingMore} onMore={moreOpportunities} />}</section>
          {org.reels.length > 0 && <section aria-labelledby="orgp-reels"><div className="orgp-section-head"><h2 id="orgp-reels">Reels</h2><span>{org.reels.length}</span></div><ul className="orgp-reels">{org.reels.map(reel => <li key={reel.id}><a href={`/r/${reel.share_code}`} className="orgp-reel"><span className="orgp-reel-thumb">{reel.thumbnail_url ? <img src={reel.thumbnail_url} alt="" loading="lazy" /> : <span className="orgp-reel-ig" aria-hidden="true">{reel.provider === 'instagram' ? 'Instagram' : 'Video'}</span>}<span className="orgp-play" aria-hidden="true">▶</span></span><span className="orgp-reel-title">{reel.title}</span></a></li>)}</ul></section>}
        </div>
      </div>
    </article>
    <Footer />
  </main>
}
