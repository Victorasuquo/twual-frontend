// "Continue with Google": one button for Runner and organisation sign-in, drawn to Google's
// brand guidelines (white surface, grey outline, full-colour G, 12px gap). It asks the API
// whether Google sign-in is configured and renders nothing when it is not, so nobody lands on
// a dead end. The flow itself is a full-page navigation to the API, which redirects to Google.
import { useEffect, useState } from 'react'
import { API_URL } from './lib/api'
import './styles/google.css'

let providers: Promise<{ google: boolean }> | null = null
function loadProviders(): Promise<{ google: boolean }> {
  providers ??= fetch(`${API_URL}/auth/providers`, { headers: { Accept: 'application/json' } })
    .then(response => response.ok ? response.json() as Promise<{ google?: unknown }> : Promise.reject(new Error(String(response.status))))
    .then(body => ({ google: body.google === true }))
    .catch(() => { providers = null; return { google: true } }) // network blip: show it; the API reports problems on the callback
  return providers
}

/** null while unknown (render the button: no layout jump), then true/false. */
export function useGoogleSignIn(): boolean | null {
  const [available, setAvailable] = useState<boolean | null>(null)
  useEffect(() => { let live = true; void loadProviders().then(result => { if (live) setAvailable(result.google) }); return () => { live = false } }, [])
  return available
}

export function GoogleMark() {
  return <svg className="google-mark" aria-hidden="true" viewBox="0 0 48 48" width="18" height="18"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" /><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" /><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" /><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" /></svg>
}

/** Full-width Google button with an "or" divider (below, or above with dividerFirst). Renders nothing if Google is off. */
export function GoogleSignIn({ next, dividerLabel = 'or with email', dividerFirst = false }: { next: string; dividerLabel?: string; dividerFirst?: boolean }) {
  const available = useGoogleSignIn()
  // Production hides a button that cannot work. Development keeps it visible and says why, so a
  // missing GOOGLE_CLIENT_ID on the API never looks like a missing feature.
  if (available === false && !import.meta.env.DEV) return null
  const href = `${API_URL}/auth/google/start?redirect=${encodeURIComponent(next)}`
  const off = available === false
  const button = <>
    <a className={`google-signin${off ? ' is-off' : ''}`} href={href} data-reload aria-describedby={off ? 'google-off-note' : undefined}><GoogleMark /><span>Continue with Google</span></a>
    {off && <p className="google-off-note" id="google-off-note">Development note: Google sign-in is off on this API. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in twual-backend/.env and restart it.</p>}
  </>
  const divider = <div className="google-divider" role="separator"><span>{dividerLabel}</span></div>
  return dividerFirst ? <>{divider}<div className="google-after">{button}</div></> : <>{button}{divider}</>
}
