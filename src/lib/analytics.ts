// Google Analytics 4, only with the visitor's consent and only when VITE_GA_MEASUREMENT_ID is set.
// Nothing loads before "Allow". Page views send the path only: query strings and hashes can carry
// tokens (password reset, invites) or ids, so they are never sent. Account pages are not tracked.
import { isPrivatePath } from './seo'

const ID = (import.meta.env.VITE_GA_MEASUREMENT_ID as string | undefined)?.trim() || ''
export const ANALYTICS_ID = /^G-[A-Z0-9]{4,16}$/.test(ID) ? ID : ''
const KEY = 'twual.analytics.consent'
export type Consent = 'granted' | 'denied'

type Gtag = (...args: unknown[]) => void
declare global { interface Window { dataLayer?: unknown[]; gtag?: Gtag; [key: `ga-disable-${string}`]: boolean } }

export function storedConsent(): Consent | null {
  try { const value = localStorage.getItem(KEY); return value === 'granted' || value === 'denied' ? value : null } catch { return null }
}

let loaded = false
function load() {
  if (loaded || !ANALYTICS_ID) return
  loaded = true
  window[`ga-disable-${ANALYTICS_ID}`] = false
  window.dataLayer = window.dataLayer || []
  // gtag must push the arguments object itself, as Google's snippet does.
  // eslint-disable-next-line prefer-rest-params
  window.gtag = function gtag() { window.dataLayer!.push(arguments) } as Gtag
  window.gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' })
  window.gtag('js', new Date())
  window.gtag('config', ANALYTICS_ID, { send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false })
  const script = document.createElement('script')
  script.async = true
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ANALYTICS_ID)}`
  document.head.appendChild(script)
}

export function setConsent(value: Consent) {
  try { localStorage.setItem(KEY, value) } catch { /* private mode: the choice lasts this visit */ }
  window.dispatchEvent(new Event('twual:consent-chosen'))
  if (!ANALYTICS_ID) return
  if (value === 'granted') { load(); trackPage(window.location.pathname) }
  else window[`ga-disable-${ANALYTICS_ID}`] = true
}

export function clearConsent() {
  try { localStorage.removeItem(KEY) } catch { /* ignore */ }
  if (ANALYTICS_ID) window[`ga-disable-${ANALYTICS_ID}`] = true
  window.dispatchEvent(new Event('twual:consent-reset'))
}

export function startAnalytics() { if (storedConsent() === 'granted') load() }

let lastPath = ''
export function trackPage(pathname: string) {
  if (!ANALYTICS_ID || storedConsent() !== 'granted' || !window.gtag) return
  const path = pathname.replace(/\/+$/, '') || '/'
  if (isPrivatePath(path) && !path.startsWith('/app')) return // admin, auth, invites: never sent
  if (path === lastPath) return
  lastPath = path
  // In-app pages are grouped so no ids from the path reach Google.
  const reported = path.startsWith('/app') ? '/app' : path.replace(/^\/(o|r|s)\/[^/]+$/, '/$1/:code')
  window.gtag('event', 'page_view', { page_location: `${window.location.origin}${reported}`, page_path: reported, page_title: document.title })
}
