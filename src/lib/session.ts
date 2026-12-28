// One session for the whole app (Runner, Source and admin are roles on the same account).
// Access tokens are short-lived; http.ts refreshes them transparently with the refresh token.
const KEY = 'twual_session'
const LEGACY_KEYS = ['twual_access_token', 'twual_source_token', 'twual_admin_token']

export type SessionTokens = { access_token: string; refresh_token: string }
type Listener = (tokens: SessionTokens | null) => void
const listeners = new Set<Listener>()

function read(): SessionTokens | null {
  try { const raw = window.localStorage.getItem(KEY); return raw ? JSON.parse(raw) as SessionTokens : null } catch { return null }
}

export const session = {
  get: read,
  access: () => read()?.access_token ?? '',
  refresh: () => read()?.refresh_token ?? '',
  set(tokens: SessionTokens) {
    window.localStorage.setItem(KEY, JSON.stringify({ access_token: tokens.access_token, refresh_token: tokens.refresh_token }))
    LEGACY_KEYS.forEach(key => window.localStorage.removeItem(key))
    listeners.forEach(listener => listener(tokens))
  },
  clear() {
    window.localStorage.removeItem(KEY)
    LEGACY_KEYS.forEach(key => window.localStorage.removeItem(key))
    listeners.forEach(listener => listener(null))
  },
  subscribe(listener: Listener) { listeners.add(listener); return () => { listeners.delete(listener) } },
}

// Keep tabs in sync: signing out in one tab signs out the others.
window.addEventListener('storage', event => { if (event.key === KEY) listeners.forEach(listener => listener(read())) })
