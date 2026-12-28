/// <reference types="vite-plugin-pwa/client" />
// Service worker registration, the "update available" toast, the offline notice and the install button.
// registerPwa() and captureInstallPrompt() run once from main.tsx; <PwaPrompts/> is mounted beside <App/>.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { registerSW } from 'virtual:pwa-register'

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

/** Update toast plus a connection notice. Mounted once for the whole app. */
export function PwaPrompts() {
  const pwa = usePwa()
  const [online, setOnline] = useState(() => navigator.onLine)
  const [readyShown, setReadyShown] = useState(false)
  const readyTimer = useRef(0)
  useEffect(() => { const on = () => setOnline(true); const off = () => setOnline(false); window.addEventListener('online', on); window.addEventListener('offline', off); return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off) } }, [])
  useEffect(() => { if (!pwa.offlineReady || !isStandalone()) return; setReadyShown(true); readyTimer.current = window.setTimeout(() => setReadyShown(false), 5000); return () => window.clearTimeout(readyTimer.current) }, [pwa.offlineReady])
  return <div className="pwa-toasts" aria-live="polite">
    {!online && <div className="pwa-toast pwa-offline" role="status"><span className="dot" aria-hidden="true" /><p><strong>You are offline.</strong> Pages you have opened still work. New opportunities will load when you reconnect.</p></div>}
    {pwa.needRefresh && <div className="pwa-toast" role="status"><p><strong>Update available.</strong> Reload to get the latest Twual.</p><div><button type="button" className="button button-accent button-small" onClick={() => { void updateSW?.(true) }}>Reload</button><button type="button" className="pwa-dismiss" onClick={() => setState({ needRefresh: false })}>Later</button></div></div>}
    {readyShown && !pwa.needRefresh && online && <div className="pwa-toast" role="status"><p><strong>Ready offline.</strong> Twual is saved on this device.</p><button type="button" className="pwa-dismiss" onClick={() => setReadyShown(false)}>Close</button></div>}
  </div>
}
