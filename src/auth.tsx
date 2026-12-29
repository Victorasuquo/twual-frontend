// Workstream F owns this file: sign-in / sign-up screen (email + Google), the Google callback,
// email verification, password reset and the verify-your-email banner.
import { FormEvent, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { API_URL } from './lib/api'
import { errorMessage, runnerApi, safeRedirect, setPageMeta } from './lib/api/runner'
import { navigate } from './lib/router'
import { session } from './lib/session'
import './styles/runner.css'

type Mode = 'signin' | 'signup' | 'forgot'

function AuthFrame({ kicker, title, children }: { kicker: string; title: ReactNode; children: ReactNode }) {
  return <main className="runner-auth auth-screen"><a className="wordmark" href="/"><span className="mark">t</span> twual</a><section><p className="kicker">{kicker}</p><h1>{title}</h1>{children}</section></main>
}

function GoogleButton({ next }: { next: string }) {
  return <a className="button google-button" href={`${API_URL}/auth/google/start?redirect=${encodeURIComponent(next)}`} data-reload><svg aria-hidden="true" viewBox="0 0 18 18" width="16" height="16"><path fill="#4285F4" d="M17.6 9.2c0-.6-.1-1.2-.2-1.7H9v3.3h4.8a4.1 4.1 0 0 1-1.8 2.7v2.2h2.9c1.7-1.6 2.7-3.9 2.7-6.5z" /><path fill="#34A853" d="M9 18c2.4 0 4.5-.8 6-2.2l-2.9-2.2c-.8.5-1.8.9-3.1.9-2.4 0-4.4-1.6-5.1-3.8H.9v2.3A9 9 0 0 0 9 18z" /><path fill="#FBBC05" d="M3.9 10.7a5.4 5.4 0 0 1 0-3.4V5H.9a9 9 0 0 0 0 8z" /><path fill="#EA4335" d="M9 3.6c1.3 0 2.5.5 3.5 1.4l2.6-2.6A9 9 0 0 0 .9 5l3 2.3C4.6 5.2 6.6 3.6 9 3.6z" /></svg>Continue with Google</a>
}

/** Email + password sign in / sign up, with Google and forgot-password. `next` is where to go afterwards. */
export function AuthScreen({ initialMode = 'signin', next = '/app', onAuthenticated }: { initialMode?: Mode; next?: string; onAuthenticated?: () => void }) {
  const [mode, setMode] = useState<Mode>(initialMode); const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [fullName, setFullName] = useState(''); const [terms, setTerms] = useState(false)
  const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [notice, setNotice] = useState('')
  const destination = safeRedirect(next)
  useEffect(() => { setPageMeta(mode === 'signup' ? 'Create your free account · Twual' : mode === 'forgot' ? 'Reset your password · Twual' : 'Sign in · Twual', 'Sign in to Twual to see opportunities matched to you.') }, [mode])
  const switchTo = (value: Mode) => { setMode(value); setError(''); setNotice('') }
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setError(''); setNotice('')
    if (mode === 'signup' && !terms) { setError('Please agree to the Terms and Privacy Policy to continue.'); return }
    setBusy(true)
    try {
      if (mode === 'forgot') { await runnerApi.requestPasswordReset(email); setNotice('If an account exists for that email, a reset link is on its way. It expires in an hour.'); return }
      const tokens = mode === 'signin' ? await runnerApi.login({ email, password }) : await runnerApi.register({ email, full_name: fullName, password, accept_terms: true })
      session.set({ access_token: tokens.access_token, refresh_token: tokens.refresh_token })
      if (destination.startsWith('/app') && destination.split('?')[0] === window.location.pathname) onAuthenticated?.()
      else navigate(destination, true)
    } catch (reason) { setError(errorMessage(reason, 'Could not sign you in')) } finally { setBusy(false) }
  }
  const title = mode === 'signup' ? <>Your Line,<br /><em>built around you.</em></> : mode === 'forgot' ? <>Locked out?<br /><em>Let's fix that.</em></> : <>Your Line,<br /><em>ready when you are.</em></>
  return <AuthFrame kicker={mode === 'signup' ? 'CREATE A FREE RUNNER ACCOUNT' : mode === 'forgot' ? 'RESET YOUR PASSWORD' : 'WELCOME BACK'} title={title}>
    {mode !== 'forgot' && <div className="auth-tabs" role="tablist" aria-label="Account"><button role="tab" aria-selected={mode === 'signin'} className={mode === 'signin' ? 'active' : ''} onClick={() => switchTo('signin')}>Sign in</button><button role="tab" aria-selected={mode === 'signup'} className={mode === 'signup' ? 'active' : ''} onClick={() => switchTo('signup')}>Create account</button></div>}
    <p>{mode === 'signup' ? 'Free forever. Five fresh opportunities a day, matched to your interests, with no payment to apply. Ever.' : mode === 'forgot' ? 'Enter the email you signed up with and we will send you a link to choose a new password.' : 'Sign in to see your matched opportunities, Locker, deadlines and Trail.'}</p>
    {mode !== 'forgot' && <><GoogleButton next={destination} /><div className="auth-divider"><span>or with email</span></div></>}
    <form onSubmit={submit} noValidate={false}>
      {mode === 'signup' && <label>Your name<input required minLength={2} maxLength={160} value={fullName} onChange={event => setFullName(event.target.value)} autoComplete="name" /></label>}
      <label>Email<input required type="email" value={email} onChange={event => setEmail(event.target.value)} autoComplete="email" inputMode="email" /></label>
      {mode !== 'forgot' && <label>Password<input required minLength={8} maxLength={128} type="password" value={password} onChange={event => setPassword(event.target.value)} autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} aria-describedby={mode === 'signup' ? 'password-hint' : undefined} />{mode === 'signup' && <small id="password-hint">At least 8 characters.</small>}</label>}
      {mode === 'signup' && <label className="auth-terms"><input type="checkbox" required checked={terms} onChange={event => setTerms(event.target.checked)} /><span>I agree to the <a href="/terms" target="_blank" rel="noopener">Terms</a> and <a href="/privacy" target="_blank" rel="noopener">Privacy Policy</a>.</span></label>}
      <button className="button button-accent" disabled={busy || (mode === 'signup' && !terms)}>{busy ? 'One moment…' : mode === 'signin' ? 'Open my Line ↗' : mode === 'signup' ? 'Create my free account ↗' : 'Send reset link ↗'}</button>
    </form>
    {error && <p className="form-error" role="alert">{error}</p>}
    {notice && <p className="auth-notice" role="status">{notice}</p>}
    {mode === 'signin' && <button className="text-link runner-switch" onClick={() => switchTo('forgot')}>Forgot your password?</button>}
    {mode === 'forgot' && <button className="text-link runner-switch" onClick={() => switchTo('signin')}>Back to sign in</button>}
    <a className="text-link" href="/">Back to Twual ↗</a>
  </AuthFrame>
}

/** Google lands here with #code=...&redirect=... (or #error=...). Exchange the one-time code for a session. */
export function AuthCallback() {
  const [error, setError] = useState(''); const started = useRef(false)
  useEffect(() => {
    if (started.current) return
    started.current = true
    setPageMeta('Signing you in · Twual')
    const params = new URLSearchParams(window.location.hash.slice(1))
    window.history.replaceState(null, '', window.location.pathname) // never leave the code in history
    const code = params.get('code'); const failure = params.get('error')
    if (failure || !code) { setError(failure === 'access_denied' ? 'Google sign-in was cancelled.' : failure ? 'Google sign-in did not complete. Please try again.' : 'This sign-in link is incomplete.'); return }
    runnerApi.googleExchange(code).then(tokens => { session.set({ access_token: tokens.access_token, refresh_token: tokens.refresh_token }); navigate(safeRedirect(params.get('redirect')), true) }).catch(reason => setError(errorMessage(reason, 'This sign-in link has expired. Please try again.')))
  }, [])
  if (!error) return <AuthFrame kicker="GOOGLE SIGN-IN" title={<>Signing you in<br /><em>one moment.</em></>}><p className="runner-status" aria-busy="true">Checking with Google…</p></AuthFrame>
  return <AuthFrame kicker="GOOGLE SIGN-IN" title={<>That did not<br /><em>quite work.</em></>}><p className="form-error" role="alert">{error}</p><div className="auth-actions"><a className="button button-accent" href="/app?mode=signin">Back to sign in ↗</a></div></AuthFrame>
}

function useQueryToken(): string {
  const [token] = useState(() => new URLSearchParams(window.location.search).get('token') || '')
  useEffect(() => { if (token) window.history.replaceState(null, '', window.location.pathname) }, [token])
  return token
}

export function VerifyEmailPage() {
  const token = useQueryToken(); const [state, setState] = useState<'working' | 'done' | 'failed'>(token ? 'working' : 'failed'); const [error, setError] = useState(token ? '' : 'This verification link is incomplete.'); const started = useRef(false)
  useEffect(() => {
    setPageMeta('Verify your email · Twual')
    if (!token || started.current) return
    started.current = true
    runnerApi.verifyEmail(token).then(() => setState('done')).catch(reason => { setState('failed'); setError(errorMessage(reason, 'This link has expired.')) })
  }, [token])
  if (state === 'working') return <AuthFrame kicker="EMAIL VERIFICATION" title={<>Checking<br /><em>your link…</em></>}><p className="runner-status" aria-busy="true">Verifying…</p></AuthFrame>
  if (state === 'done') return <AuthFrame kicker="EMAIL VERIFIED" title={<>You are<br /><em>verified.</em></>}><p>Deadline reminders and your weekly picks will now reach your inbox.</p><div className="auth-actions"><a className="button button-accent" href="/app">Open my Line ↗</a></div></AuthFrame>
  return <AuthFrame kicker="EMAIL VERIFICATION" title={<>That link<br /><em>did not work.</em></>}><p className="form-error" role="alert">{error}</p><p>Verification links expire. Sign in and use “Resend email” on the banner to get a fresh one.</p><div className="auth-actions"><a className="button button-accent" href="/app">Go to my Line ↗</a></div></AuthFrame>
}

export function ResetPasswordPage() {
  const token = useQueryToken(); const [password, setPassword] = useState(''); const [confirm, setConfirm] = useState(''); const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [done, setDone] = useState(false)
  useEffect(() => { setPageMeta('Choose a new password · Twual') }, [])
  if (!token) return <AuthScreen initialMode="forgot" />
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setError('')
    if (password !== confirm) return setError('The two passwords do not match.')
    setBusy(true)
    try { await runnerApi.confirmPasswordReset(token, password); session.clear(); setDone(true) } catch (reason) { setError(errorMessage(reason, 'This reset link has expired. Request a new one.')) } finally { setBusy(false) }
  }
  if (done) return <AuthFrame kicker="PASSWORD UPDATED" title={<>All set.<br /><em>Sign in again.</em></>}><p>Your password has changed and other devices were signed out.</p><div className="auth-actions"><a className="button button-accent" href="/app?mode=signin">Sign in ↗</a></div></AuthFrame>
  return <AuthFrame kicker="RESET YOUR PASSWORD" title={<>Choose a<br /><em>new password.</em></>}><form onSubmit={submit}><label>New password<input required minLength={8} maxLength={128} type="password" autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)} /></label><label>Confirm new password<input required minLength={8} maxLength={128} type="password" autoComplete="new-password" value={confirm} onChange={event => setConfirm(event.target.value)} /></label><button className="button button-accent" disabled={busy}>{busy ? 'Saving…' : 'Save new password ↗'}</button></form>{error && <p className="form-error" role="alert">{error}</p>}<a className="text-link" href="/app?mode=signin">Back to sign in ↗</a></AuthFrame>
}

/** Shown in the runner until the email address is verified. */
export function VerifyEmailBanner({ email }: { email: string }) {
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle'); const [error, setError] = useState('')
  const resend = async () => { setState('sending'); try { await runnerApi.resendVerification(); setState('sent') } catch (reason) { setError(errorMessage(reason, 'Could not send the email')); setState('error') } }
  return <div className="verify-banner" role="status"><p><strong>Verify your email.</strong> We sent a link to {email}. Verified accounts get deadline reminders and account recovery.</p>{state === 'sent' ? <span>Sent. Check your inbox and spam folder.</span> : <button className="button button-small button-dark" onClick={() => void resend()} disabled={state === 'sending'}>{state === 'sending' ? 'Sending…' : 'Resend email'}</button>}{state === 'error' && <span className="verify-error">{error}</span>}</div>
}
