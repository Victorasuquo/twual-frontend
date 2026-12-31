import { session } from './session'

export type RunnerProfile = {
  id: string;
  nationality: string | null;
  location: string | null;
  career_stage: string | null;
  interests: string[];
  skills: string[];
  constraints: Record<string, unknown>;
  education_level?: string | null;
  completion_percent: number;
};

export type MeResponse = { id: string; email: string; full_name: string; role: string; email_verified?: boolean; has_password?: boolean; google_linked?: boolean; avatar_url?: string | null; profile: RunnerProfile | null };
export type Resume = { id: string; filename: string; size_bytes: number; parse_status: string; extracted_facts: Record<string, unknown> };
export type OpportunityMedia = { type?: string; media_type?: string; url?: string; poster?: string; alt_text?: string; title?: string };
export type Opportunity = {
  id: string; title: string; summary: string; category: string; location: string; application_url: string; source_url: string;
  deadline: string | null; benefits: string[]; eligibility: Record<string, unknown>; status: string; verification_label: string;
  fit_score?: number | null; fit_reason?: string | null; subcategory?: string | null;
  source?: { name?: string; tier?: string; initials?: string; logo?: string }; media?: OpportunityMedia[];
  deadline_status?: string; effort?: { label?: string; minutes?: number | null };
  value?: { label?: string; amount?: number; currency?: string; [key: string]: unknown };
  where?: { label?: string; mode?: string; [key: string]: unknown }; level?: string | null;
  required_documents?: string[]; application_steps?: string[]; matched_factors?: string[]; missing_requirements?: string[]; is_locked?: boolean;
  share_code?: string | null; sponsored?: boolean; published_at?: string | null; locked?: false;
  organisation?: { id: string; name: string; slug: string | null; logo_url: string | null; verified: boolean } | null;
};
export type Quota = { plan: 'free' | 'pro'; limit: number | null; used: number; remaining: number | null; resets_at: string };
/** An opportunity beyond today's free quota: no summary, links or eligibility. */
export type LineTeaser = { id: string; locked: true; category: string; location: string; deadline: string | null; organisation: { name: string; logo_url: string | null } | null; title_hint: string };
export type LineItem = Opportunity | LineTeaser;
export type LineResponse = { items: LineItem[]; quota: Quota; next_offset: number | null };
export type OnboardingState = { completion_percent: number; nationality?: string | null; location?: string | null; career_stage?: string | null; education_level?: string | null; missing_fields: string[]; can_enter_line: boolean; interests: string[]; skills: string[]; constraints: Record<string, unknown>; latest_resume: Resume | null };
export type Move = { id: string; opportunity_id: string; status: string; notes?: string | null; updated_at?: string | null; remind_at?: string | null; checklist?: { id: string; label: string; done: boolean }[]; opportunity?: { id: string; title: string; category: string; deadline: string | null; share_code: string | null } | null };
export type Notification = { id: string; notification_type: string; title: string; body: string; data: Record<string, unknown>; read_at: string | null; created_at: string };
export type OperationsStatus = { services: Record<string, string>; backup: { status: string; manifest_key: string; completed_at?: string; age_hours?: number; run_id?: string }; configuration: { storage: boolean; malware_scanning: boolean; error_tracking: boolean; metrics: boolean; rate_limiting: boolean; retention: Record<string, number> }; billing?: BillingAdminHealth };
export type AnalyticsOverview = { counts: Record<string, number>; opportunities_by_status: Record<string, number>; events_by_type: Record<string, number> };
export type LineFacets = { categories: string[]; locations: string[]; efforts: string[]; total: number };
export type Source = { id: string; name: string; organisation_type: string; website?: string | null; role: string; verified: boolean; verification_tier: string };
export type SourceAnalytics = { organisation_id: string; totals: Record<string, number>; by_opportunity: Record<string, Record<string, number>> };
export type IngestionCandidate = { id: string; source_url: string; title: string; summary: string; category: string; location: string; application_url: string; deadline: string | null; benefits: string[]; eligibility: Record<string, unknown>; confidence: number; status: string; duplicate_of: string | null; raw_snapshot_ref: string | null };
export type SheetSyncConfig = { enabled: boolean; spreadsheet_id: string; source_url: string; sheet_name: string; last_synced_at: string | null };
export type SheetSyncRun = { id: string; spreadsheet_id: string; source_url: string; sheet_name: string; status: string; total_rows: number; candidate_rows: number; rejected_rows: number; duplicate_rows: number; warning_rows: number; error_message: string | null; started_at: string; completed_at: string | null };
export type SheetSyncRow = { id: string; run_id: string; row_number: number; sheet_record_id: string | null; dedupe_key: string; title: string; provider: string; status: string; candidate_id: string | null; image_url: string | null; normalized_data: Record<string, unknown>; validation_errors: string[]; warnings: string[] };
export type SheetSyncRunDetail = SheetSyncRun & { rows: SheetSyncRow[]; rows_next_offset: number | null; pending_rows: number };
/** Every list endpoint pages 20 at a time. */
export type ApiPage<T> = { items: T[]; next_offset: number | null; total?: number | null };
export const pageQuery = (offset = 0, extra: Record<string, string | undefined> = {}) => { const params = new URLSearchParams({ offset: String(offset), limit: '20' }); Object.entries(extra).forEach(([key, value]) => { if (value) params.set(key, value) }); return params.toString() };
export type BillingInterval = 'month' | 'year';
export type BillingCurrency = 'NGN' | 'USD';
/** One price of a plan from GET /billing/plans (amounts in kobo or cents). */
export type BillingPrice = { interval: BillingInterval; currency: BillingCurrency; amount_minor: number; display_amount: string; monthly_equivalent_minor: number; monthly_equivalent_display: string; savings_percent: number; available: boolean };
/** price_minor/currency/interval are the legacy monthly NGN fields; prices holds the full catalogue. */
export type BillingPlan = { code: string; display_name: string; price_minor: number; currency: string; interval: string; features: string[]; active: boolean; paystack_configured?: boolean; available?: boolean; coming_soon?: boolean; tagline?: string | null; prices?: BillingPrice[] };
export type BillingCheckoutChoice = { plan?: 'twual_pro'; interval: BillingInterval; currency: BillingCurrency };
export type PaymentProvider = 'paystack' | 'flutterwave';
export type Subscription = { id: string; plan_code: string; status: string; provider_subscription_ref: string | null; provider?: PaymentProvider | null; current_period_end?: string | null; cancel_at_period_end?: boolean; cancelled_at?: string | null; last_payment_status?: string | null; billing_interval?: BillingInterval | null; currency?: BillingCurrency | null };
export type BillingPayment = { id: string; reference: string; amount: number; currency: string; channel: string | null; status: string; paid_at: string | null; receipt_url?: string | null };
export type BillingSummary = { current_plan: BillingPlan; subscription: Subscription | null; entitlement_active: boolean; pending_checkout: boolean; latest_payment_status: string | null; next_billing_date: string | null };
export type BillingCheckout = { reference: string; authorization_url: string; checkout_session_id: string; status: string; provider?: PaymentProvider };
export type BillingCheckoutStatus = { reference: string; status: string; plan_code: string; provider?: PaymentProvider | null; authorization_url?: string | null; payment_status?: string | null; subscription_status?: string | null; entitlement_active: boolean; message?: string | null; billing_interval?: BillingInterval | null; currency?: BillingCurrency | null; amount?: number | null };
export type BillingAdminHealth = { configured: boolean; environment: string; plan_code_configured: boolean; webhook_url_configured: boolean; last_received_webhook?: string | null; last_processed_webhook?: string | null; failed_webhook_count: number; duplicate_event_count: number; pending_payment_count: number; failed_payment_count: number; subscription_states: Record<string, number>; providers?: PaymentProviderHealth[]; checkout_order?: PaymentProvider[] };
export type PlanCheckRow = { provider: PaymentProvider; interval: BillingInterval; currency: BillingCurrency; plan: string | null; expected_amount_minor: number; status: 'checked' | 'not_set' | 'provider_not_configured' | 'error'; ok: boolean; problems: string[]; found?: { name?: string | null; amount_minor: number | null; currency: string | null; interval: string | null; active: boolean } };
export type PaymentProviderHealth = { name: PaymentProvider; label: string; configured: boolean; takes_checkouts: boolean; environment: string; plans: Record<'month_ngn' | 'year_ngn' | 'month_usd' | 'year_usd', boolean>; webhook_secret_configured: boolean; last_webhook_at?: string | null; unprocessed_webhooks: number; active_subscriptions: number; circuit_open: boolean; consecutive_failures: number; last_error?: string | null; last_failure_at?: number | null; last_success_at?: number | null };

const configuredApiUrl = import.meta.env.VITE_API_URL as string | undefined
if (import.meta.env.PROD && !configuredApiUrl) throw new Error('VITE_API_URL must be set for production builds')
export const API_URL = (configuredApiUrl ?? 'http://127.0.0.1:8000/api/v1').replace(/\/+$/, '')

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) { super(message); this.status = status }
}

let refreshing: Promise<boolean> | null = null
/**
 * Refresh tokens are single-use on the server: replaying a spent one revokes every session.
 * So refreshes are serialised across tabs with the Web Locks API, and a tab that waited for
 * the lock re-reads the session first, because another tab has usually already refreshed it.
 */
async function refreshSession(): Promise<boolean> {
  const staleRefresh = session.refresh()
  if (!staleRefresh) return false
  const run = async () => {
    const current = session.refresh()
    if (!current) return false
    if (current !== staleRefresh) return true // another tab refreshed while we waited
    try {
      const response = await fetch(`${API_URL}/auth/refresh`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: current }) })
      if (!response.ok) { if (response.status === 401) session.clear(); return false }
      session.set(await response.json()); return true
    } catch { return false }
  }
  refreshing ??= (async () => {
    try { return navigator.locks ? await navigator.locks.request('twual-refresh', run) : await run() } finally { setTimeout(() => { refreshing = null }, 0) }
  })()
  return refreshing
}

/**
 * Every API call goes through here. Authenticated calls always use the current session's
 * access token (the token argument callers pass is a fallback), and a 401 triggers one
 * refresh-and-retry before the session is cleared.
 */
export async function request<T>(path: string, init: RequestInit = {}, retried = false): Promise<T> {
  const headers = new Headers(init.headers)
  if (init.body !== undefined && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json')
  const authenticated = headers.has('Authorization')
  if (authenticated && session.access()) headers.set('Authorization', `Bearer ${session.access()}`)
  const response = await fetch(`${API_URL}${path}`, { ...init, headers })
  if (response.status === 401 && authenticated && !retried && await refreshSession()) return request<T>(path, init, true)
  if (!response.ok) {
    const detail = await response.text()
    let message = detail || `Twual API request failed: ${response.status}`
    try { const parsed = JSON.parse(detail) as { detail?: unknown }; if (typeof parsed.detail === 'string') message = parsed.detail; else if (Array.isArray(parsed.detail)) message = parsed.detail.map((item: { msg?: string }) => item.msg ?? '').filter(Boolean).join('; ') || message } catch { /* plain response */ }
    if (response.status === 401 && authenticated) session.clear()
    throw new ApiError(message, response.status)
  }
  return response.status === 204 ? (undefined as T) : response.json()
}
export const auth = (token = ''): HeadersInit => ({ Authorization: `Bearer ${token || session.access()}` });

export const twualApi = {
  register: (body: { email: string; full_name: string; password: string; accept_terms: boolean }) => request<{ access_token: string; refresh_token: string }>('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  login: (body: { email: string; password: string }) => request<{ access_token: string; refresh_token: string }>('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  getProfile: (token: string) => request<MeResponse>('/me', { headers: auth(token) }),
  updateProfile: (token: string, body: Partial<RunnerProfile>) => request<{ profile: RunnerProfile }>('/me', { method: 'PATCH', headers: auth(token), body: JSON.stringify(body) }),
  getOnboarding: (token: string) => request<OnboardingState>('/me/onboarding', { headers: auth(token) }),
  updateOnboarding: (token: string, body: { profile?: Partial<RunnerProfile>; constraints?: Record<string, unknown> }) => request<OnboardingState>('/me/onboarding', { method: 'PATCH', headers: auth(token), body: JSON.stringify(body) }),
  uploadResume: (token: string, file: File) => { const form = new FormData(); form.append('file', file); return request<Resume>('/me/resume', { method: 'POST', headers: auth(token), body: form }); },
  parseResume: (token: string, resumeId: string) => request<Resume>(`/me/resume/${resumeId}/parse`, { method: 'POST', headers: auth(token) }),
  getLine: (token: string, query: { search?: string; category?: string; location?: string; sort?: string; locked_only?: boolean; deadline_within_days?: number; effort?: string; offset?: number; limit?: number } = {}) => {
    const params = new URLSearchParams(); Object.entries(query).forEach(([key, value]) => { if (value !== undefined && value !== '') params.set(key, String(value)); });
    return request<LineResponse>(`/line${params.toString() ? `?${params}` : ''}`, { headers: auth(token) });
  },
  getLineFacets: (token: string) => request<LineFacets>('/line/facets', { headers: auth(token) }),
  getOpportunity: (token: string, id: string) => request<Opportunity>(`/line/${id}`, { headers: auth(token) }),
  getEligibility: (token: string, id: string) => request<{ matched: string[]; missing: string[]; requirements: Record<string, unknown> }>(`/line/${id}/eligibility`, { headers: auth(token) }),
  getMedia: (token: string, id: string) => request<OpportunityMedia[]>(`/line/${id}/media`, { headers: auth(token) }),
  getLocker: (token: string, offset = 0) => request<ApiPage<Opportunity>>(`/locker?${pageQuery(offset)}`, { headers: auth(token) }),
  lock: (token: string, id: string) => request<{ status: string }>(`/opportunities/${id}/lock`, { method: 'POST', headers: auth(token) }),
  unlock: (token: string, id: string) => request<void>(`/opportunities/${id}/lock`, { method: 'DELETE', headers: auth(token) }),
  move: (token: string, id: string, body: { status: string; notes?: string }) => request<Move>(`/opportunities/${id}/move`, { method: 'POST', headers: auth(token), body: JSON.stringify(body) }),
  getTrail: (token: string) => request<Move[]>('/trail', { headers: auth(token) }),
  feedback: (token: string, id: string, action: 'dismiss' | 'not_relevant' | 'seen') => request<{ status: string }>(`/opportunities/${id}/feedback`, { method: 'POST', headers: auth(token), body: JSON.stringify({ action }) }),
  report: (token: string, id: string, reason: string, details?: string) => request(`/opportunities/${id}/report`, { method: 'POST', headers: auth(token), body: JSON.stringify({ reason, details }) }),
  recordEvent: (token: string, id: string, eventType: 'impression' | 'qualified_view' | 'click' | 'lock' | 'move' | 'landing' | 'share', metadata: Record<string, unknown> = {}) => request<{ status: string }>(`/opportunities/${id}/events`, { method: 'POST', headers: auth(token), body: JSON.stringify({ event_type: eventType, metadata }) }),
  impression: (token: string, id: string) => request(`/line/${id}/impression`, { method: 'POST', headers: auth(token) }),
  share: (token: string, id: string) => request(`/line/${id}/share`, { method: 'POST', headers: auth(token) }),
  getOperations: (token: string) => request<OperationsStatus>('/admin/operations', { headers: auth(token) }),
  getAnalytics: (token: string) => request<AnalyticsOverview>('/admin/analytics/overview', { headers: auth(token) }),
  getNotifications: (token: string) => request<Notification[]>('/notifications', { headers: auth(token) }),
  markNotificationRead: (token: string, id: string) => request<Notification>(`/notifications/${id}/read`, { method: 'POST', headers: auth(token) }),
  getSources: (token: string) => request<Source[]>('/sources/mine', { headers: auth(token) }),
  createSource: (token: string, body: { name: string; organisation_type: string; website?: string }) => request<{ id: string; status: string; verification_tier: string }>('/sources/onboarding', { method: 'POST', headers: auth(token), body: JSON.stringify(body) }),
  getSource: (token: string, id: string) => request<Source & { verification_status: string }>(`/sources/${id}`, { headers: auth(token) }),
  getSourceOpportunities: (token: string, id: string, offset = 0) => request<ApiPage<Opportunity>>(`/sources/${id}/opportunities?${pageQuery(offset)}`, { headers: auth(token) }),
  getSourceAnalytics: (token: string, id: string) => request<SourceAnalytics>(`/sources/${id}/analytics`, { headers: auth(token) }),
  createSourceOpportunity: (token: string, id: string, body: { title: string; summary: string; category: string; location: string; application_url: string; source_url: string; deadline?: string; benefits: string[]; eligibility: Record<string, unknown> }) => request<Opportunity>(`/sources/${id}/opportunities`, { method: 'POST', headers: auth(token), body: JSON.stringify(body) }),
  submitSourceOpportunity: (token: string, sourceId: string, opportunityId: string) => request<Opportunity>(`/sources/${sourceId}/opportunities/${opportunityId}/submit`, { method: 'POST', headers: auth(token) }),
  getReviews: (token: string, offset = 0) => request<ApiPage<Opportunity>>(`/admin/reviews?${pageQuery(offset)}`, { headers: auth(token) }),
  getIngestionCandidates: (token: string, offset = 0) => request<ApiPage<IngestionCandidate>>(`/admin/ingestion/candidates?${pageQuery(offset)}`, { headers: auth(token) }),
  getSheetSyncConfig: (token: string) => request<SheetSyncConfig>('/admin/sheet-sync/config', { headers: auth(token) }),
  getSheetSyncRuns: (token: string) => request<SheetSyncRun[]>('/admin/sheet-sync/runs', { headers: auth(token) }),
  getSheetSyncRun: (token: string, id: string) => request<SheetSyncRunDetail>(`/admin/sheet-sync/runs/${id}`, { headers: auth(token) }),
  getSheetSyncRunRows: (token: string, id: string, offset: number) => request<ApiPage<SheetSyncRow>>(`/admin/sheet-sync/runs/${id}/rows?${pageQuery(offset)}`, { headers: auth(token) }),
  syncOpportunitySheet: (token: string) => request<SheetSyncRunDetail>('/admin/sheet-sync/sync', { method: 'POST', headers: auth(token) }),
  publishSheetSyncRow: (token: string, rowId: string) => request<Opportunity>(`/admin/sheet-sync/rows/${rowId}/publish`, { method: 'POST', headers: auth(token) }),
  rejectSheetSyncRow: (token: string, rowId: string) => request<{ status: string }>(`/admin/sheet-sync/rows/${rowId}/reject`, { method: 'POST', headers: auth(token) }),
  publishAllSheetSyncRows: (token: string, runId: string) => request<{ status: string; published: number; rejected: number; duplicates: number }>(`/admin/sheet-sync/runs/${runId}/publish-all`, { method: 'POST', headers: auth(token) }),
  approveOpportunity: (token: string, id: string) => request<Opportunity>(`/admin/opportunities/${id}/approve`, { method: 'POST', headers: auth(token) }),
  approveCandidate: (token: string, id: string) => request<Opportunity>(`/admin/ingestion/candidates/${id}/approve`, { method: 'POST', headers: auth(token) }),
  rejectCandidate: (token: string, id: string) => request<{ status: string }>(`/admin/ingestion/candidates/${id}/reject`, { method: 'POST', headers: auth(token) }),
  getBillingPlans: () => request<BillingPlan[]>('/billing/plans'),
  getBillingSummary: (token: string) => request<BillingSummary>('/billing/summary', { headers: auth(token) }),
  getBillingPayments: (token: string) => request<BillingPayment[]>('/billing/payments', { headers: auth(token) }),
  startBillingCheckout: (token: string, choice: BillingCheckoutChoice = { interval: 'month', currency: 'NGN' }) => request<BillingCheckout>('/billing/checkout', { method: 'POST', headers: auth(token), body: JSON.stringify({ plan: choice.plan || 'twual_pro', interval: choice.interval, currency: choice.currency }) }),
  getBillingCheckout: (token: string, reference: string) => request<BillingCheckoutStatus>(`/billing/checkout/${encodeURIComponent(reference)}`, { headers: auth(token) }),
  verifyBillingCheckout: (token: string, reference: string) => request<BillingCheckoutStatus>(`/billing/checkout/${encodeURIComponent(reference)}/verify`, { method: 'POST', headers: auth(token) }),
  cancelBillingSubscription: (token: string) => request<{ status: string; cancel_at_period_end: boolean }>('/billing/subscription/cancel', { method: 'POST', headers: auth(token) }),
  resumeBillingSubscription: (token: string) => request<{ status: string; cancel_at_period_end: boolean }>('/billing/subscription/resume', { method: 'POST', headers: auth(token) }),
  getAdminBillingHealth: (token: string) => request<BillingAdminHealth>('/admin/billing/health', { headers: auth(token) }),
  refreshSiteMetrics: (token: string) => request<{ lines: string[]; fetched_at: string | null }>('/admin/site-metrics/refresh', { method: 'POST', headers: auth(token) }),
  checkAdminBillingPlans: (token: string) => request<{ ok: boolean; plans: PlanCheckRow[] }>('/admin/billing/plans/check', { method: 'POST', headers: auth(token) }),
  reconcileAdminBilling: (token: string, reference: string) => request<{ reference: string; provider?: PaymentProvider; provider_status: string; processed: boolean }>(`/admin/billing/reconcile/${encodeURIComponent(reference)}`, { method: 'POST', headers: auth(token) }),
};
