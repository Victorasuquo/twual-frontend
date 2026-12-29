// Admin → Customers client. Backend: app/routers/customers.py.
import { auth, request } from '../api'

export type Ranked = { label: string; count: number }
export type CustomerMetrics = {
  total: number; new_today: number; new_yesterday: number; active_today: number; new_7d: number; new_prev_7d: number
  pro: number; pro_percent: number; verified_percent: number; onboarded_percent: number; suspended: number
  signups_14d: { date: string; count: number }[]; top_regions: Ranked[]; top_countries: Ranked[]; top_categories: Ranked[]; locked_categories: Ranked[]
}
export type CustomerStatus = 'active' | 'suspended' | 'deleted'
export type CustomerRow = { id: string; full_name: string; email: string; avatar_url: string | null; role: string; status: CustomerStatus; plan: 'pro' | 'free'; email_verified: boolean; location: string | null; country: string | null; joined_at: string; last_active_at: string | null; locks: number }
export type CustomerPage = { items: CustomerRow[]; page: number; page_size: number; total: number; pages: number }
export type CustomerQuery = { q?: string; status?: CustomerStatus | 'all'; plan?: 'pro' | 'free' | 'all'; joined?: 'today' | '7d' | '30d' | 'all'; country?: string; sort?: 'newest' | 'oldest' | 'name' | 'active'; page?: number; page_size?: number }
export type CustomerOpportunity = { id: string; title: string; category: string; deadline: string | null; status: string; organisation: string | null }
export type CustomerDetail = {
  id: string; full_name: string; email: string; avatar_url: string | null; bio: string | null; role: string; status: CustomerStatus
  suspended_at: string | null; suspended_reason: string | null; deleted_at: string | null; email_verified: boolean; sign_in: string[]; joined_at: string
  profile: { nationality: string | null; location: string | null; career_stage: string | null; education_level: string | null; interests: string[]; skills: string[]; completion_percent: number }
  plan: { name: 'pro' | 'free'; pro_until: string | null; subscription: { status: string; interval: string; currency: string; current_period_end: string | null; cancel_at_period_end: boolean } | null }
  stats: { locked: number; moves: number; opportunities_seen: number; seen_today: number; reels_watched: number; watch_minutes: number }
  locks: (CustomerOpportunity & { locked_at: string })[]
  moves: (CustomerOpportunity & { move_status: string; updated_at: string })[]
  recent_views: { id: string; title: string; source: string; viewed_at: string }[]
  history: { action: string; at: string; actor_id: string | null; details: Record<string, unknown> }[]
}

const post = <T,>(path: string, body?: unknown) => request<T>(path, { method: 'POST', headers: { ...auth(), 'Content-Type': 'application/json' }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) })
const qs = (query: CustomerQuery) => { const params = new URLSearchParams(); Object.entries(query).forEach(([key, value]) => { if (value !== undefined && value !== '' && value !== null) params.set(key, String(value)) }); const text = params.toString(); return text ? `?${text}` : '' }

export const customersApi = {
  metrics: () => request<CustomerMetrics>('/admin/customers/metrics', { headers: auth() }),
  list: (query: CustomerQuery) => request<CustomerPage>(`/admin/customers${qs(query)}`, { headers: auth() }),
  detail: (id: string) => request<CustomerDetail>(`/admin/customers/${encodeURIComponent(id)}`, { headers: auth() }),
  suspend: (id: string, reason: string) => post<{ status: CustomerStatus }>(`/admin/customers/${encodeURIComponent(id)}/suspend`, { reason }),
  reactivate: (id: string) => post<{ status: CustomerStatus }>(`/admin/customers/${encodeURIComponent(id)}/reactivate`),
  signOut: (id: string) => post<{ status: CustomerStatus }>(`/admin/customers/${encodeURIComponent(id)}/sign-out`),
  remove: (id: string, confirm_email: string) => post<{ status: CustomerStatus }>(`/admin/customers/${encodeURIComponent(id)}/delete`, { confirm_email }),
}
