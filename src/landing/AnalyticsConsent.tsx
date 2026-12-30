import { useEffect, useState } from 'react'
import { ANALYTICS_ID, setConsent, storedConsent } from '../lib/analytics'

/** Asks once, before any analytics loads. Only shown when Google Analytics is configured. */
export function AnalyticsConsent() {
  const [open, setOpen] = useState(() => Boolean(ANALYTICS_ID) && storedConsent() === null)
  useEffect(() => { const reopen = () => setOpen(Boolean(ANALYTICS_ID)); window.addEventListener('twual:consent-reset', reopen); return () => window.removeEventListener('twual:consent-reset', reopen) }, [])
  if (!open) return null
  const choose = (value: 'granted' | 'denied') => { setConsent(value); setOpen(false) }
  return <section className="consent-banner" role="dialog" aria-live="polite" aria-label="Analytics choice"><p>Can we use Google Analytics to see which pages help people most? It sets cookies, never sees your account details, and you can change your mind any time. <a href="/privacy">Privacy</a></p><div className="consent-actions"><button className="button button-outline button-small" onClick={() => choose('denied')}>No thanks</button><button className="button button-dark button-small" onClick={() => choose('granted')}>Allow</button></div></section>
}
