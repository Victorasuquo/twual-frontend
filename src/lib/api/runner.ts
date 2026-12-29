// Runner app client (workstream F): taxonomy, auth flows, CV suggestions, Trail history, account.
// Backend: app/routers/{auth,me,line}.py.
import { ApiError, auth, request, type LineItem, type LineTeaser, type Quota, type Resume, type RunnerProfile } from '../api'

export type { LineItem, LineResponse, LineTeaser, Quota } from '../api'
export const isTeaser = (item: LineItem): item is LineTeaser => item.locked === true

export type TaxonomyItem = { slug: string; label: string; description?: string }
export type InterestField = { slug: string; label: string; tags: TaxonomyItem[] }
export type Taxonomy = { categories: TaxonomyItem[]; interest_fields: InterestField[]; career_stages: TaxonomyItem[]; education_levels: TaxonomyItem[]; locations: (TaxonomyItem & { kind: 'state' | 'scope' })[]; nationalities: string[]; countries?: Country[]; legacy_nationalities?: Record<string, string> }
export type Country = { code: string; name: string; region_label: string; has_regions: boolean }
export type CountryRegions = Country & { regions: string[] }
export type TokenPair = { access_token: string; refresh_token: string; verification_token?: string | null }
export type MoveStep = { id: string; status: string; notes: string | null; created_at: string }
export type CvSuggestions = { skills: string[]; interests: string[]; career_stage: string | null; education_level: string | null; fields: string[]; languages: string[]; years_experience: number | null }
export type ParsedResume = Resume & { suggestions: CvSuggestions }
// Tracker (GET /tracker, PATCH /trail/{id}); mirrors app/schemas.py Tracker* and TrailUpdate.
export type ChecklistItem = { id: string; label: string; done: boolean }
export type ChecklistItemIn = { id?: string | null; label: string; done: boolean }
export type TrackerUrgency = 'closed' | 'today' | 'this_week' | 'soon' | 'later' | 'none'
export type TrackerStage = 'locked' | 'planned' | 'started' | 'submitted' | 'landed' | 'withdrawn'
export type TrackerOrganisation = { id: string; name: string; slug: string | null; logo_url: string | null; verified: boolean }
export type TrackerOpportunity = { id: string; title: string; category: string; location: string; deadline: string | null; application_url: string; share_code: string | null; status: string; organisation: TrackerOrganisation | null; source_name: string | null }
export type TrackerMove = { id: string; status: Exclude<TrackerStage, 'locked'>; notes: string | null; updated_at: string | null; remind_at: string | null; reminder_sent_at: string | null; checklist: ChecklistItem[] }
export type TrackerItem = { opportunity: TrackerOpportunity; locked: boolean; locked_at: string | null; move: TrackerMove | null; days_left: number | null; urgency: TrackerUrgency }
export type TrackerSummary = { locked: number; planned: number; started: number; submitted: number; landed: number; withdrawn: number; active: number; closing_this_week: number; next_deadline: { opportunity_id: string; title: string; deadline: string } | null }
export type TrackerResponse = { items: TrackerItem[]; summary: TrackerSummary }
/** Only the fields sent change. `remind_at: null` clears the reminder; checklist items without an id are new. */
export type TrailPatch = { status?: TrackerMove['status']; notes?: string | null; remind_at?: string | null; checklist?: ChecklistItemIn[] }
export type ProfilePatch = Partial<Pick<RunnerProfile, 'nationality' | 'location' | 'career_stage' | 'education_level' | 'interests' | 'skills' | 'constraints'>>

let taxonomyCache: Promise<Taxonomy> | null = null

export const runnerApi = {
  regions: (code: string) => request<CountryRegions>(`/taxonomy/countries/${encodeURIComponent(code)}/regions`),
  taxonomy: () => { taxonomyCache ??= request<Taxonomy>('/taxonomy').catch(error => { taxonomyCache = null; throw error }); return taxonomyCache },
  quota: () => request<Quota>('/line/quota', { headers: auth() }),
  tracker: () => request<TrackerResponse>('/tracker', { headers: auth() }),
  updateTrail: (opportunityId: string, body: TrailPatch) => request<TrackerItem>(`/trail/${opportunityId}`, { method: 'PATCH', headers: auth(), body: JSON.stringify(body) }),
  trailHistory: (opportunityId: string) => request<MoveStep[]>(`/trail/${opportunityId}/history`, { headers: auth() }),
  parseResume: (resumeId: string) => request<ParsedResume>(`/me/resume/${resumeId}/parse`, { method: 'POST', headers: auth() }),
  applyResume: (resumeId: string, body: { skills?: string[]; interests?: string[]; career_stage?: string; education_level?: string }) => request<{ profile: RunnerProfile }>(`/me/resume/${resumeId}/apply`, { method: 'POST', headers: auth(), body: JSON.stringify(body) }),
  updateProfile: (body: ProfilePatch) => request<{ profile: RunnerProfile }>('/me', { method: 'PATCH', headers: auth(), body: JSON.stringify(body) }),
  exportData: () => request<Record<string, unknown>>('/me/export', { headers: auth() }),
  deleteAccount: () => request<void>('/me', { method: 'DELETE', headers: auth(), body: JSON.stringify({ confirmation: 'DELETE MY ACCOUNT' }) }),
  // Auth (workstream A's endpoints)
  register: (body: { email: string; full_name: string; password: string; accept_terms: true }) => request<TokenPair>('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  login: (body: { email: string; password: string }) => request<TokenPair>('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  logout: () => request<void>('/auth/logout', { method: 'POST', headers: auth() }),
  verifyEmail: (token: string) => request<{ status: string }>('/auth/verify-email', { method: 'POST', body: JSON.stringify({ token }) }),
  resendVerification: () => request<{ status: string }>('/auth/resend-verification', { method: 'POST', headers: auth() }),
  requestPasswordReset: (email: string) => request<{ status: string }>('/auth/request-password-reset', { method: 'POST', body: JSON.stringify({ email }) }),
  confirmPasswordReset: (token: string, password: string) => request<{ status: string }>('/auth/confirm-password-reset', { method: 'POST', body: JSON.stringify({ token, password }) }),
  changePassword: (body: { current_password?: string; new_password: string }) => request<TokenPair>('/auth/change-password', { method: 'POST', headers: auth(), body: JSON.stringify(body) }),
  googleExchange: (code: string) => request<TokenPair>('/auth/google/exchange', { method: 'POST', body: JSON.stringify({ code }) }),
}

/** Only same-site relative paths are allowed as post-auth redirects (no //host, no schemes). */
/** Opening a full opportunity counts against the daily quota, so it always happens in the app. */
export function openOpportunityPath(id: string, signedIn: boolean): string {
  const inApp = `/app?open=${encodeURIComponent(id)}`
  return signedIn ? inApp : `/app?mode=signup&next=${encodeURIComponent(inApp)}`
}

export function safeRedirect(value: string | null | undefined, fallback = '/app'): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\') || /[\r\n]/.test(value)) return fallback
  return value
}

export const isQuotaError = (error: unknown) => error instanceof ApiError && error.status === 402
export const errorMessage = (error: unknown, fallback: string) => error instanceof Error && error.message ? error.message : fallback

/** Ask the browser to save a JSON document as a file. */
export function downloadJson(filename: string, data: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
  const link = document.createElement('a'); link.href = url; link.download = filename; document.body.appendChild(link); link.click(); link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Set the page title and meta description (and their Open Graph twins when present). */
export function setPageMeta(title: string, description?: string) {
  document.title = title
  const set = (selector: string, attribute: 'name' | 'property', key: string, value: string) => { let tag = document.head.querySelector<HTMLMetaElement>(selector); if (!tag) { tag = document.createElement('meta'); tag.setAttribute(attribute, key); document.head.appendChild(tag) } tag.content = value }
  set('meta[property="og:title"]', 'property', 'og:title', title)
  if (description) { set('meta[name="description"]', 'name', 'description', description); set('meta[property="og:description"]', 'property', 'og:description', description) }
}
