// Workstream F owns this file: full-screen swipeable Reels player with watch tracking.
import { useCallback, useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { ApiError, twualApi } from './lib/api'
import { reelsApi, type Reel } from './lib/api/reels'
import { errorMessage, setPageMeta } from './lib/api/runner'
import { navigate } from './lib/router'
import { session } from './lib/session'
import { ShareButton } from './share'
import './styles/reels.css'

type YTPlayer = {
  playVideo(): void; pauseVideo(): void; mute(): void; unMute(): void; getCurrentTime(): number; getDuration(): number
  cueVideoById(id: string): void; loadVideoById(id: string): void; seekTo(seconds: number, allowSeekAhead: boolean): void; destroy(): void
}
type YTEvent = { data: number; target: YTPlayer }
type YTNamespace = { Player: new (element: HTMLElement, options: { host?: string; width?: string; height?: string; playerVars: Record<string, string | number>; events: { onReady?: (event: YTEvent) => void; onStateChange?: (event: YTEvent) => void; onError?: (event: YTEvent) => void } }) => YTPlayer }
declare global { interface Window { YT?: YTNamespace & { loaded?: number }; onYouTubeIframeAPIReady?: () => void } }

const PLAYING = 1, PAUSED = 2, ENDED = 0
let youtubeApi: Promise<YTNamespace> | null = null
/** Load https://www.youtube.com/iframe_api once for the whole app. */
function loadYouTube(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT)
  youtubeApi ??= new Promise<YTNamespace>((resolve, reject) => {
    const previous = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => { previous?.(); if (window.YT) resolve(window.YT) }
    const script = document.createElement('script'); script.src = 'https://www.youtube.com/iframe_api'; script.async = true
    script.onerror = () => { youtubeApi = null; reject(new Error('YouTube could not load')) }
    document.head.appendChild(script)
  })
  return youtubeApi
}

function useMedia(query: string): boolean {
  const [matches, setMatches] = useState(() => window.matchMedia?.(query).matches ?? false)
  useEffect(() => { const list = window.matchMedia?.(query); if (!list) return; const update = () => setMatches(list.matches); list.addEventListener('change', update); return () => list.removeEventListener('change', update) }, [query])
  return matches
}
const device = () => window.matchMedia?.('(pointer: coarse)').matches ? 'mobile' : 'desktop'
const noop = () => undefined
const posterFor = (reel: Reel) => reel.thumbnail_url || (reel.provider === 'youtube' ? `https://i.ytimg.com/vi/${encodeURIComponent(reel.provider_video_id)}/hqdefault.jpg` : null)
const compactNumber = (value: number) => new Intl.NumberFormat('en', { notation: 'compact' }).format(value)

/** Watch-session tracking for one slide: start, 5s heartbeats while playing, final heartbeat + end. */
function useWatchTracking(reel: Reel, player: RefObject<YTPlayer | null>) {
  const sessionId = useRef<string | null>(null); const starting = useRef(false); const wanted = useRef(false); const timer = useRef<number | undefined>(undefined)
  const position = () => { try { return { position: player.current?.getCurrentTime() ?? 0, duration: player.current?.getDuration() ?? 0 } } catch { return { position: 0, duration: 0 } } }
  const finish = useCallback((beacon = false) => {
    wanted.current = false; window.clearInterval(timer.current)
    const id = sessionId.current; if (!id) return
    sessionId.current = null
    const body = { ...position(), playing: false }
    if (beacon) { reelsApi.endBeacon(id, body); return }
    void reelsApi.heartbeat(id, body).catch(noop).finally(() => { void reelsApi.end(id, body).catch(noop) })
  }, [])
  const start = useCallback(() => {
    wanted.current = true
    if (sessionId.current || starting.current) return
    starting.current = true
    reelsApi.startWatch(reel.id, { orientation: reel.orientation, device: device() }).then(({ session_id }) => {
      sessionId.current = session_id
      if (!wanted.current) { finish(); return } // stopped while the session was being created
      window.clearInterval(timer.current)
      timer.current = window.setInterval(() => { const id = sessionId.current; if (id) void reelsApi.heartbeat(id, { ...position(), playing: true }).catch(noop) }, 5000)
    }).catch(noop).finally(() => { starting.current = false })
  }, [reel.id, reel.orientation, finish])
  useEffect(() => {
    const hide = () => { if (document.visibilityState === 'hidden') { try { player.current?.pauseVideo() } catch { /* player gone */ } finish(true) } }
    const leave = () => finish(true)
    document.addEventListener('visibilitychange', hide); window.addEventListener('pagehide', leave)
    return () => { document.removeEventListener('visibilitychange', hide); window.removeEventListener('pagehide', leave); finish() }
  }, [finish])
  return { start, finish }
}

function YouTubeStage({ reel, active, soundOn, onSoundOn, reducedMotion }: { reel: Reel; active: boolean; soundOn: boolean; onSoundOn: () => void; reducedMotion: boolean }) {
  const host = useRef<HTMLDivElement>(null); const player = useRef<YTPlayer | null>(null); const activeRef = useRef(active); const soundRef = useRef(soundOn)
  const [ready, setReady] = useState(false); const [playing, setPlaying] = useState(false); const [ended, setEnded] = useState(false); const [progress, setProgress] = useState(0); const [failed, setFailed] = useState('')
  const tracking = useWatchTracking(reel, player)
  activeRef.current = active; soundRef.current = soundOn
  useEffect(() => {
    let cancelled = false
    loadYouTube().then(YT => {
      if (cancelled || !host.current) return
      const target = document.createElement('div'); host.current.appendChild(target)
      player.current = new YT.Player(target, {
        host: 'https://www.youtube-nocookie.com', width: '100%', height: '100%',
        playerVars: { autoplay: 1, mute: 1, controls: 0, rel: 0, playsinline: 1, modestbranding: 1, iv_load_policy: 3, disablekb: 1, fs: 0, origin: window.location.origin },
        events: {
          onReady: ({ target: yt }) => { if (cancelled) return; if (soundRef.current) yt.unMute(); else yt.mute(); if (activeRef.current && !reducedMotion) yt.loadVideoById(reel.provider_video_id); else yt.cueVideoById(reel.provider_video_id); setReady(true) },
          onStateChange: ({ data }) => { if (data === PLAYING) { setPlaying(true); setEnded(false); if (activeRef.current) tracking.start() } else if (data === PAUSED || data === ENDED) { setPlaying(false); tracking.finish(); if (data === ENDED) setEnded(true) } },
          onError: () => setFailed('This video cannot be played here.'),
        },
      })
    }).catch(reason => setFailed(errorMessage(reason, 'Video unavailable')))
    return () => { cancelled = true; try { player.current?.destroy() } catch { /* already gone */ } player.current = null; if (host.current) host.current.innerHTML = '' }
  }, [reel.provider_video_id])
  useEffect(() => {
    const yt = player.current; if (!ready || !yt) return
    if (active) { if (soundOn) yt.unMute(); else yt.mute(); if (!reducedMotion) yt.playVideo() }
    else { tracking.finish(); yt.pauseVideo(); yt.cueVideoById(reel.provider_video_id); setProgress(0) } // stop, back to the poster, stay preloaded
  }, [active, ready])
  useEffect(() => { if (ready && active && soundOn) player.current?.unMute() }, [soundOn])
  useEffect(() => {
    if (!active || !playing) return
    const id = window.setInterval(() => { const yt = player.current; if (!yt) return; const duration = yt.getDuration(); setProgress(duration ? Math.min(100, (yt.getCurrentTime() / duration) * 100) : 0) }, 250)
    return () => window.clearInterval(id)
  }, [active, playing])
  const toggle = () => { const yt = player.current; if (!yt || !ready) return; if (playing) yt.pauseVideo(); else { if (ended) yt.seekTo(0, true); yt.playVideo() } }
  const unmute = () => { onSoundOn(); const yt = player.current; if (yt) { yt.unMute(); yt.playVideo() } }
  const poster = posterFor(reel)
  return <div className={`reel-stage reel-${reel.orientation}`}>
    {poster && !playing && <img className="reel-poster" src={poster} alt="" aria-hidden="true" />}
    <div className="reel-frame" ref={host} />
    <button className="reel-tap" onClick={toggle} aria-label={playing ? `Pause ${reel.title}` : `Play ${reel.title}`}>{!playing && ready && (reducedMotion || ended || !active) && <span className="reel-play" aria-hidden="true">{ended ? '↺' : '▶'}</span>}</button>
    {active && ready && !soundOn && <button className="reel-sound" onClick={unmute}>🔇 Tap for sound</button>}
    {failed && <p className="reel-failed" role="alert">{failed} <a href={reel.source_url} target="_blank" rel="noopener noreferrer">Watch on YouTube ↗</a></p>}
    <div className="reel-progress" aria-hidden="true"><i style={{ width: `${progress}%` }} /></div>
  </div>
}

function InstagramStage({ reel }: { reel: Reel }) {
  const poster = posterFor(reel)
  const open = () => { window.open(reel.source_url, '_blank', 'noopener,noreferrer'); void reelsApi.openExternal(reel.id).catch(noop) }
  return <div className="reel-stage reel-instagram">{poster ? <img className="reel-poster" src={poster} alt="" /> : <div className="reel-gradient" aria-hidden="true" />}<button className="button button-accent reel-ig-button" onClick={open}>Watch on Instagram ↗</button></div>
}

/** One reel: video (or Instagram poster) with the Twual overlay. Used by /reels and /r/{code}. */
export function ReelPlayer({ reel, active = true, mounted = true, soundOn, onSoundOn, standalone = false }: { reel: Reel; active?: boolean; mounted?: boolean; soundOn?: boolean; onSoundOn?: () => void; standalone?: boolean }) {
  const [localSound, setLocalSound] = useState(false); const reducedMotion = useMedia('(prefers-reduced-motion: reduce)'); const portraitPhone = useMedia('(orientation: portrait) and (pointer: coarse)')
  const [locked, setLocked] = useState(false); const [note, setNote] = useState(''); const slide = useRef<HTMLElement>(null)
  const sound = soundOn ?? localSound; const enableSound = onSoundOn ?? (() => setLocalSound(true))
  const signedIn = Boolean(session.access())
  const opportunity = reel.opportunity; const org = reel.organisation
  const openOpportunity = () => { if (!opportunity) return; navigate(signedIn ? `/app?open=${encodeURIComponent(opportunity.id)}` : `/o/${encodeURIComponent(opportunity.share_code)}`) }
  const lock = async () => {
    if (!opportunity) return
    if (!signedIn) return navigate(`/app?mode=signup&next=${encodeURIComponent(`/r/${reel.share_code}`)}`)
    try { await twualApi.lock('', opportunity.id); setLocked(true); setNote('Saved to your Locker') } catch (reason) { setNote(reason instanceof ApiError && reason.status === 402 ? 'Daily free limit reached. Go Pro for unlimited.' : errorMessage(reason, 'Could not save')) }
    window.setTimeout(() => setNote(''), 3000)
  }
  const rotate = async () => { try { await slide.current?.requestFullscreen?.(); await (screen.orientation as unknown as { lock?: (value: string) => Promise<void> }).lock?.('landscape') } catch { /* not supported: the hint stays */ } }
  const poster = posterFor(reel)
  return <section className={`reel-slide ${standalone ? 'reel-standalone' : ''}`} ref={slide} aria-label={reel.title}>
    {reel.provider === 'instagram' ? <InstagramStage reel={reel} /> : mounted ? <YouTubeStage reel={reel} active={active} soundOn={sound} onSoundOn={enableSound} reducedMotion={reducedMotion} /> : <div className={`reel-stage reel-${reel.orientation}`}>{poster && <img className="reel-poster" src={poster} alt="" loading="lazy" />}</div>}
    {standalone && <header className="reel-topbar"><a className="wordmark" href="/"><span className="mark">t</span> twual</a><a className="button button-small button-accent" href="/reels">More reels ↗</a></header>}
    <div className="reel-overlay">
      <div className="reel-meta">
        {org && (org.slug ? <a className="reel-org" href={`/orgs/${org.slug}`}>{org.logo_url ? <img src={org.logo_url} alt="" /> : <span>{org.name.slice(0, 1)}</span>}{org.name}{org.verified && <b className="verified" aria-label="Verified">✓</b>}</a> : <span className="reel-org"><span>{org.name.slice(0, 1)}</span>{org.name}{org.verified && <b className="verified" aria-label="Verified">✓</b>}</span>)}
        <h2>{reel.title}</h2>
        {reel.caption && <p>{reel.caption}</p>}
        <small>{compactNumber(reel.stats.views)} views{reel.stats.watchers_now > 0 ? ` · ${compactNumber(reel.stats.watchers_now)} watching now` : ''}</small>
        {opportunity && <button className="reel-cta" onClick={openOpportunity}>View opportunity ↗</button>}
        {reel.orientation === 'landscape' && portraitPhone && reel.provider === 'youtube' && <button className="reel-rotate" onClick={() => void rotate()}>⟳ Rotate for full screen</button>}
      </div>
      <div className="reel-rail">
        <ShareButton compact targetType="reel" targetId={reel.id} title={reel.title} fallbackPath={`/r/${reel.share_code}`} className="reel-rail-button" />
        {opportunity && <button className={`reel-rail-button ${locked ? 'locked' : ''}`} onClick={() => void lock()} aria-pressed={locked} aria-label={locked ? 'Locked in your Locker' : `Lock ${opportunity.title}`}>{locked ? '✓' : '+'}</button>}
      </div>
    </div>
    {note && <p className="reel-note" role="status">{note}</p>}
  </section>
}

export function ReelsPage() {
  const [items, setItems] = useState<Reel[]>([]); const [cursor, setCursor] = useState<string | null>(null); const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [done, setDone] = useState(false)
  const [active, setActive] = useState(0); const [soundOn, setSoundOn] = useState(false); const feed = useRef<HTMLDivElement>(null); const loadingRef = useRef(false)
  const reducedMotion = useMedia('(prefers-reduced-motion: reduce)')
  const load = async (next: string | null) => {
    if (loadingRef.current) return
    loadingRef.current = true; setLoading(true); setError('')
    try { const page = await reelsApi.feed(next, 10); setItems(current => next ? [...current, ...page.items.filter(item => !current.some(existing => existing.id === item.id))] : page.items); setCursor(page.next_cursor); setDone(!page.next_cursor) } catch (reason) { setError(errorMessage(reason, 'Could not load reels')) } finally { loadingRef.current = false; setLoading(false) }
  }
  useEffect(() => { setPageMeta('Reels · Twual', 'Short videos from verified organisations about scholarships, fellowships, jobs and more.'); void load(null) }, [])
  useEffect(() => { if (!done && cursor && items.length && active >= items.length - 3) void load(cursor) }, [active, items.length, cursor, done])
  useEffect(() => {
    const root = feed.current; if (!root) return
    const observer = new IntersectionObserver(entries => { entries.forEach(entry => { if (entry.isIntersecting) setActive(Number((entry.target as HTMLElement).dataset.index)) }) }, { root, threshold: 0.75 })
    root.querySelectorAll('[data-index]').forEach(node => observer.observe(node))
    return () => observer.disconnect()
  }, [items.length])
  const go = useCallback((index: number) => { const node = feed.current?.querySelector<HTMLElement>(`[data-index="${index}"]`); node?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' }) }, [reducedMotion])
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))) return
      if (event.key === 'ArrowDown' || event.key === 'j') { event.preventDefault(); go(Math.min(items.length - 1, active + 1)) }
      if (event.key === 'ArrowUp' || event.key === 'k') { event.preventDefault(); go(Math.max(0, active - 1)) }
    }
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey)
  }, [active, items.length, go])
  const home = session.access() ? '/app' : '/'
  return <main className="reels-shell">
    <header className="reels-top"><a className="reels-back" href={home} aria-label="Back">←</a><strong>Reels</strong>{!session.access() && <a className="button button-small button-accent" href="/app?mode=signup&next=/reels">Join free</a>}</header>
    <div className="reels-feed" ref={feed} tabIndex={-1} aria-label="Reels. Use the arrow keys or J and K to move between videos.">
      {items.map((reel, index) => <div className="reel-snap" data-index={index} key={reel.id}><ReelPlayer reel={reel} active={index === active} mounted={Math.abs(index - active) <= 1} soundOn={soundOn} onSoundOn={() => setSoundOn(true)} /></div>)}
      {!items.length && !loading && !error && <div className="reels-empty"><span className="empty-orbit">t</span><h1>No reels yet.</h1><p>Verified organisations are recording their first stories. Check back soon.</p><a className="button button-accent" href={home}>Back to Twual ↗</a></div>}
      {error && <div className="reels-empty" role="alert"><h1>Reels did not load.</h1><p>{error}</p><button className="button button-accent" onClick={() => void load(items.length ? cursor : null)}>Try again</button></div>}
      {loading && <div className={items.length ? 'reels-more' : 'reels-empty'} aria-busy="true"><p className="runner-status">Loading reels…</p></div>}
    </div>
  </main>
}
