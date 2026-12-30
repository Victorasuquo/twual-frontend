/// <reference types="vite-plugin-pwa/client" />
// Service worker registration, the "update available" toast, the offline notice and the install button.
// registerPwa() and captureInstallPrompt() run once from main.tsx; <PwaPrompts/> is mounted beside <App/>.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { registerSW } from 'virtual:pwa-register'
import { ANALYTICS_ID, storedConsent } from '../lib/analytics'
import { usePathname } from '../lib/router'

type BeforeInstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }
type PwaState = { needRefresh: boolean; offlineReady: boolean; installEvent: BeforeInstallPromptEvent | null; installed: boolean }

let state: PwaState = { needRefresh: false, offlineReady: false, installEvent: null, installed: false }
const listeners = new Set<() => void>()
const setState = (patch: Partial<PwaState>) => { state = { ...state, ...patch }; listeners.forEach(fn => fn()) }
const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn) } }
const usePwa = () => useSyncExternalStore(subscribe, () => state)

let updateSW: ((reload?: boolean) => Promise<void>) | null = null

export function registerPwa() {
  if (!('serviceWorker' in navigator)) return
  updateSW = registerSW({
    onNeedRefresh: () => setState({ needRefresh: true }),
    onOfflineReady: () => setState({ offlineReady: true }),
    // Check for a new deploy every hour while the app stays open (Runners keep the PWA open for days).
    onRegisteredSW: (_url, registration) => { if (registration) window.setInterval(() => { if (navigator.onLine) registration.update().catch(() => undefined) }, 60 * 60 * 1000) },
  })
}

export function captureInstallPrompt() {
  window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); setState({ installEvent: event as BeforeInstallPromptEvent }) })
  window.addEventListener('appinstalled', () => setState({ installEvent: null, installed: true }))
}

const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
const isMacSafari = () => { const ua = navigator.userAgent; return navigator.platform === 'MacIntel' && navigator.maxTouchPoints <= 1 && /Version\/(1[7-9]|[2-9]\d)\./.test(ua) && /Safari/.test(ua) && !/Chrome|Chromium|Edg\//.test(ua) }
const isIosSafari = () => { const ua = navigator.userAgent; const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); return ios && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua) }

/** "Install app" control. Renders nothing when the app is installed or the browser cannot install it. */
export function InstallAppButton({ className = 'button button-outline button-small' }: { className?: string }) {
  const pwa = usePwa()
  const [hint, setHint] = useState(false)
  const [standalone] = useState(isStandalone)
  const [ios] = useState(isIosSafari)
  if (standalone || pwa.installed) return null
  if (pwa.installEvent) return <button type="button" className={className} onClick={async () => { const event = pwa.installEvent!; await event.prompt(); const choice = await event.userChoice; setState({ installEvent: null, installed: choice.outcome === 'accepted' }) }}>Install app</button>
  if (!ios) return null
  return <span className="install-ios"><button type="button" className={className} aria-expanded={hint} aria-controls="ios-install-hint" onClick={() => setHint(!hint)}>Install app</button>{hint && <span id="ios-install-hint" className="install-ios-hint" role="note">Tap <strong>Share</strong> <ShareGlyph />, then <strong>Add to Home Screen</strong>.</span>}</span>
}

function ShareGlyph() { return <svg width="13" height="15" viewBox="0 0 13 15" aria-label="(the square with an arrow)" role="img"><path d="M6.5 1v8M3.5 4l3-3 3 3M2 7H1v7h11V7h-1" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" /></svg> }

const DISMISS_KEY = 'twual.install.dismissed'
const DISMISS_FOR = 14 * 24 * 60 * 60 * 1000
const HIDDEN_ON = ['/admin', '/partners', '/auth', '/app/billing', '/app/onboarding']
const recentlyDismissed = () => { try { return Date.now() - Number(localStorage.getItem(DISMISS_KEY) || 0) < DISMISS_FOR } catch { return false } }

/** "Install Twual" popup: Chrome, Edge and Android get the browser's own install prompt; iPhone and
 *  iPad Safari get the Add to Home Screen steps, Mac Safari the Add to Dock step. Shown after a short
 *  look around (8 seconds or a scroll), never over the analytics question, and not again for 14
 *  days after "Not now". */
export function InstallBanner() {
  const pwa = usePwa(); const pathname = usePathname()
  const [ios] = useState(isIosSafari); const [mac] = useState(isMacSafari); const [standalone] = useState(isStandalone)
  const [ready, setReady] = useState(false); const [dismissed, setDismissed] = useState(recentlyDismissed)
  const [consentOpen, setConsentOpen] = useState(() => Boolean(ANALYTICS_ID) && storedConsent() === null)
  useEffect(() => { const chosen = () => setConsentOpen(false); const reset = () => setConsentOpen(Boolean(ANALYTICS_ID)); window.addEventListener('twual:consent-chosen', chosen); window.addEventListener('twual:consent-reset', reset); return () => { window.removeEventListener('twual:consent-chosen', chosen); window.removeEventListener('twual:consent-reset', reset) } }, [])
  useEffect(() => {
    if (ready) return
    const show = () => setReady(true); const timer = window.setTimeout(show, 8000)
    const onScroll = () => { if (window.scrollY > 500) show() }
    window.addEventListener('scroll', onScroll, { passive: true }); return () => { window.clearTimeout(timer); window.removeEventListener('scroll', onScroll) }
  }, [ready])
  const can = pwa.installEvent ? 'prompt' : ios ? 'ios' : mac ? 'mac' : null
  if (!can || !ready || dismissed || standalone || pwa.installed || consentOpen || HIDDEN_ON.some(prefix => pathname.startsWith(prefix)) || document.body.classList.contains('modal-open')) return null
  const close = () => { try { localStorage.setItem(DISMISS_KEY, String(Date.now())) } catch { /* ignore */ } setDismissed(true) }
  const install = async () => { const event = pwa.installEvent; if (!event) return; await event.prompt(); const choice = await event.userChoice; setState({ installEvent: null, installed: choice.outcome === 'accepted' }); if (choice.outcome !== 'accepted') close() }
  return <section className="install-banner" role="dialog" aria-labelledby="install-title" aria-describedby="install-body">
    <img src="/icons/icon-192.png" alt="" width={52} height={52} />
    <div><h2 id="install-title">Get the Twual app</h2>
      {can === 'prompt' && <p id="install-body">Install Twual on this device: your Line one tap away, deadline reminders, and it keeps working on a slow connection. Free, no app store needed.</p>}
      {can === 'ios' && <><p id="install-body">Add Twual to your Home Screen for one-tap access to your Line. Free, no app store needed.</p><ol><li>Tap <strong>Share</strong> <span className="install-share"><ShareGlyph /></span> at the bottom of Safari</li><li>Choose <strong>Add to Home Screen</strong></li></ol></>}
      {can === 'mac' && <p id="install-body">Keep Twual in your Dock: in Safari, choose <strong>File → Add to Dock</strong>.</p>}
    </div>
    <div className="install-banner-actions"><button type="button" className="button button-outline button-small" onClick={close}>{can === 'prompt' ? 'Not now' : 'Got it'}</button>{can === 'prompt' && <button type="button" className="button button-accent button-small" onClick={() => void install()}>Install app</button>}</div>
  </section>
}

/** Update toast plus a connection notice. Mounted once for the whole app. */
export function PwaPrompts() {
  const pwa = usePwa()
  const [online, setOnline] = useState(() => navigator.onLine)
  const [readyShown, setReadyShown] = useState(false)
  const readyTimer = useRef(0)
  useEffect(() => { const on = () => setOnline(true); const off = () => setOnline(false); window.addEventListener('online', on); window.addEventListener('offline', off); return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off) } }, [])
  useEffect(() => { if (!pwa.offlineReady || !isStandalone()) return; setReadyShown(true); readyTimer.current = window.setTimeout(() => setReadyShown(false), 5000); return () => window.clearTimeout(readyTimer.current) }, [pwa.offlineReady])
  return <><InstallBanner /><div className="pwa-toasts" aria-live="polite">
    {!online && <div className="pwa-toast pwa-offline" role="status"><span className="dot" aria-hidden="true" /><p><strong>You are offline.</strong> Pages you have opened still work. New opportunities will load when you reconnect.</p></div>}
    {pwa.needRefresh && <div className="pwa-toast" role="status"><p><strong>Update available.</strong> Reload to get the latest Twual.</p><div><button type="button" className="button button-accent button-small" onClick={() => { void updateSW?.(true) }}>Reload</button><button type="button" className="pwa-dismiss" onClick={() => setState({ needRefresh: false })}>Later</button></div></div>}
    {readyShown && !pwa.needRefresh && online && <div className="pwa-toast" role="status"><p><strong>Ready offline.</strong> Twual is saved on this device.</p><button type="button" className="pwa-dismiss" onClick={() => setReadyShown(false)}>Close</button></div>}
  </div></>
}
