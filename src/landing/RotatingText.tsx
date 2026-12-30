// Landing "pulse" band facts rotator. Data: GET /public/site-metrics -> localStorage (refreshed at most once an hour) -> bundled copy.
//
// Accessibility choices:
// - The animated line is aria-hidden. Screen readers get the full list once, as a visually hidden list, so
//   nothing is announced on every rotation. A polite live region speaks only when the Runner steps or pauses.
// - A visible pause/play control satisfies WCAG 2.2.2. Hover, and keyboard focus reaching the control, also pause
//   it; pressing play resumes even while the control keeps focus.
// - prefers-reduced-motion: reduce starts paused on a single static line with no slide and no count-up.
//   Pressing play rotates every 3s with an instant swap and the final numbers (no motion at all).
import { useEffect, useMemo, useRef, useState } from 'react'
import { API_URL } from '../lib/api'

export const FALLBACK_LINES = [
  '$5B+ in funding pools, one feed',
  '$282.0 million in funding is open for applications right now',
  '$21.2 million in funding is open to Nigerians today',
  '2,404 opportunities are open right now',
  '1,464 open opportunities welcome Nigerians',
  "1,476 opportunities close in January. Don't miss yours",
  '552 funded scholarships, fellowships and research places for Nigerians',
  '123 fully or largely sponsored programmes for Nigerians',
  "138 funded master's and postgraduate calls are open",
  '304 PhD positions and scholarships are waiting for applicants',
  '551 jobs, internships and graduate roles are hiring now',
  '660 grants, accelerators and competitions for founders and creators',
  '409 opportunities for Nigerians come with relocation support',
  'Opportunities in 132 countries and territories, all in one feed',
  '1,524 organisations have calls open right now',
  '2,500 new opportunities added in the last 30 days',
]

export const CACHE_KEY = 'twual.siteMetrics.v1'
const MAX_AGE = 60 * 60 * 1000 // an edited Sheet line reaches returning visitors within the hour
const INTERVAL = 3000
const COUNT_MS = 1200

type Cached = { lines: string[]; savedAt: number }
function clean(value: unknown): string[] { return Array.isArray(value) ? value.filter((l): l is string => typeof l === 'string').map(l => l.trim()).filter(Boolean).slice(0, 40) : [] }
function readCache(): Cached | null { try { const raw = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null') as Cached | null; const lines = clean(raw?.lines); return lines.length && typeof raw?.savedAt === 'number' ? { lines, savedAt: raw.savedAt } : null } catch { return null } }
function writeCache(lines: string[]) { try { localStorage.setItem(CACHE_KEY, JSON.stringify({ lines, savedAt: Date.now() })) } catch { /* storage full or blocked: the in-memory lines still render */ } }

/** Lines for the rotator; never empty. */
export function useSiteMetricLines(): string[] {
  const [lines, setLines] = useState<string[]>(() => readCache()?.lines ?? FALLBACK_LINES)
  useEffect(() => {
    const cached = readCache()
    if (cached && Date.now() - cached.savedAt < MAX_AGE) return
    const controller = new AbortController(); const timer = window.setTimeout(() => controller.abort(), 6000)
    fetch(`${API_URL}/public/site-metrics`, { signal: controller.signal, headers: { Accept: 'application/json' } })
      .then(response => response.ok ? response.json() : Promise.reject(new Error(String(response.status))))
      .then((body: { lines?: unknown }) => { const next = clean(body?.lines); if (next.length) { writeCache(next); setLines(next) } })
      .catch(() => undefined) // keep cache or bundled copy
      .finally(() => window.clearTimeout(timer))
    return () => { controller.abort(); window.clearTimeout(timer) }
  }, [])
  return lines
}

// First numeric token: optional currency prefix, digits with optional thousands separators, optional decimals,
// optional magnitude ("million", "bn", or a K/M/B/T suffix as in $5B) and an optional "+", which stay as text.
const NUMBER = /([$₦£€]|USD\s?|NGN\s?)?(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?((?:\s+(?:million|billion|thousand|trillion|m|bn|k)\b|(?:bn|[KMBT])(?![a-z]))?\+?)/i
export type Parsed = { before: string; prefix: string; value: number; decimals: number; grouped: boolean; magnitude: string; after: string } | null
export function parseLine(line: string): Parsed {
  const m = NUMBER.exec(line); if (!m) return null
  const [whole, prefix = '', int, frac = '', magnitude = ''] = m
  return { before: line.slice(0, m.index), prefix, value: Number(int.replace(/,/g, '') + frac), decimals: frac ? frac.length - 1 : 0, grouped: int.includes(','), magnitude, after: line.slice(m.index + whole.length) }
}
function format(value: number, p: NonNullable<Parsed>) { return value.toLocaleString('en-US', { minimumFractionDigits: p.decimals, maximumFractionDigits: p.decimals, useGrouping: p.grouped }) }

function CountUp({ parsed, animate }: { parsed: NonNullable<Parsed>; animate: boolean }) {
  const [value, setValue] = useState(animate ? 0 : parsed.value)
  useEffect(() => {
    if (!animate) { setValue(parsed.value); return }
    let raf = 0; const start = performance.now()
    const tick = (now: number) => { const t = Math.min(1, (now - start) / COUNT_MS); const eased = 1 - Math.pow(1 - t, 3); setValue(t === 1 ? parsed.value : parsed.value * eased); if (t < 1) raf = requestAnimationFrame(tick) }
    setValue(0); raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [parsed, animate])
  return <b className="rotator-number">{parsed.prefix}{format(value, parsed)}{parsed.magnitude}</b>
}

function Line({ text, animate, active }: { text: string; animate: boolean; active: boolean }) {
  const parsed = useMemo(() => parseLine(text), [text])
  if (!parsed) return <>{text}</>
  // Inactive lines render their final value so the reserved height matches the widest text.
  return <>{parsed.before}<CountUp parsed={parsed} animate={animate && active} />{parsed.after}</>
}

function useReducedMotion() {
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => { const mq = window.matchMedia('(prefers-reduced-motion: reduce)'); const update = () => setReduced(mq.matches); mq.addEventListener('change', update); return () => mq.removeEventListener('change', update) }, [])
  return reduced
}

export function RotatingText({ className = '' }: { className?: string }) {
  const lines = useSiteMetricLines()
  const reduced = useReducedMotion()
  const [index, setIndex] = useState(0)
  const [previous, setPrevious] = useState<number | null>(null)
  const [cycle, setCycle] = useState(0)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [userPaused, setUserPaused] = useState(reduced)
  const [announce, setAnnounce] = useState('')
  const reducedRef = useRef(reduced)
  useEffect(() => { if (reduced !== reducedRef.current) { reducedRef.current = reduced; setUserPaused(reduced) } }, [reduced])
  useEffect(() => { setIndex(i => i % lines.length) }, [lines])

  const paused = userPaused || hovered || focused
  const count = lines.length
  useEffect(() => {
    if (paused || count < 2) return
    const id = window.setTimeout(() => { setPrevious(index); setIndex((index + 1) % count); setCycle(c => c + 1) }, INTERVAL)
    return () => window.clearTimeout(id)
  }, [paused, index, count, cycle])
  useEffect(() => { if (previous === null) return; const id = window.setTimeout(() => setPrevious(null), 700); return () => window.clearTimeout(id) }, [previous, cycle])

  const togglePause = () => { const next = !userPaused; setUserPaused(next); if (!next) setFocused(false); setAnnounce(next ? `Paused. ${lines[index]}` : 'Playing') }
  const current = index % count
  return <div className={`rotator ${reduced ? 'rotator-reduced' : ''} ${className}`}>
    <ul className="sr-only" aria-label="Twual in numbers">{lines.map(line => <li key={line}>{line}</li>)}</ul>
    <div className="rotator-stage" aria-hidden="true" onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
      {lines.map((line, i) => <p key={`${i}-${line}`} className={`rotator-line ${i === current ? 'is-active' : i === previous ? 'is-leaving' : ''}`}><Line text={line} animate={!reduced} active={i === current} key={i === current ? `c${cycle}` : 'idle'} /></p>)}
    </div>
    <div className="rotator-controls">
      <span className="rotator-count" aria-hidden="true">{String(current + 1).padStart(2, '0')}<i>/</i>{String(count).padStart(2, '0')}</span>
      <span className="rotator-track" aria-hidden="true">{!paused && count > 1 && <span className="rotator-progress" key={`p${cycle}-${current}`} />}</span>
      <button type="button" className="rotator-toggle" aria-pressed={userPaused} onClick={togglePause} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}>
        {userPaused ? <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 1l7 4-7 4z" fill="currentColor" /></svg> : <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 1h2v8H2zM6 1h2v8H6z" fill="currentColor" /></svg>}
        <span>{userPaused ? 'Play facts' : 'Pause facts'}</span>
      </button>
    </div>
    <span className="sr-only" aria-live="polite">{announce}</span>
  </div>
}
