// Reels feed, intake, watch tracking and analytics (workstream D). Backend: app/routers/reels.py.
import { API_URL, auth, request } from '../api'
import { session } from '../session'

export type ReelProvider = 'youtube' | 'instagram'
export type ReelOrientation = 'portrait' | 'landscape'
export type ReelStatus = 'pending' | 'published' | 'rejected'
export type ReelOrganisation = { id: string; name: string; slug: string | null; logo_url: string | null; verified: boolean }
export type ReelOpportunity = { id: string; title: string; share_code?: string | null; deadline: string | null; category: string }
export type ReelStats = { views: number; watchers_now: number }
export type Reel = {
  id: string; share_code: string; provider: ReelProvider; provider_video_id: string;
  /** True on a logged-out shared-link preview: video id, embed and source link are withheld. */
  requires_sign_in?: boolean;
  /** YouTube: https://www.youtube-nocookie.com/embed/{id}. Instagram: null (render a poster card that opens source_url). */
  embed_url: string | null; source_url: string; thumbnail_url: string | null; orientation: ReelOrientation;
  title: string; caption: string | null; tags: string[]; organisation: ReelOrganisation | null; opportunity: ReelOpportunity | null; stats: ReelStats;
}
/** Reel as seen by its organisation or an admin: adds moderation fields. */
export type ManagedReel = Reel & { status: ReelStatus; published_at: string | null; created_at: string | null; review_note: string | null }
export type ReelFeedPage = { items: Reel[]; next_cursor: string | null }
export type ReelSubmit = { url: string; title?: string; caption?: string; orientation?: ReelOrientation; opportunity_id?: string; tags?: string[] }
export type AdminReelSubmit = ReelSubmit & { organisation_id?: string }
export type ReelUpdate = { title?: string; caption?: string | null; orientation?: ReelOrientation; opportunity_id?: string | null; tags?: string[] }
export type ReelViewer = { user_id: string | null; full_name: string | null; anon: boolean; seconds_watched: number; max_position: number; completed: boolean; last_seen: string }
export type ReelViewers = { views: number; unique_viewers: number; total_watch_seconds: number; avg_watch_seconds: number; completion_rate: number; watchers_now: number; external_opens: number; viewers: ReelViewer[] }
export type ReelAggregate = { reel_id: string; title: string; status: ReelStatus; provider: ReelProvider; views: number; unique_viewers: number; total_watch_seconds: number; avg_watch_seconds: number; completion_rate: number; watchers_now: number; external_opens: number }
export type SourceReelAnalytics = { organisation_id: string; totals: { reels: number; views: number; total_watch_seconds: number; watchers_now: number }; reels: ReelAggregate[] }
export type OpportunityViewer = { user_id: string; full_name: string; email: string | null; first_seen: string; last_seen: string; views: number; sources: Array<'line' | 'detail' | 'share' | 'reel'> }
export type OpportunityViewers = { total_views: number; unique_viewers: number; viewers: OpportunityViewer[] }
export type LiveWatcher = { user_id: string | null; full_name: string | null; reel: { id: string; title: string }; position: number; last_heartbeat_at: string }
export type LiveViewer = { user_id: string; full_name: string | null; opportunity: { id: string; title: string }; source: string; at: string }
export type AdminLive = { watching_now: LiveWatcher[]; viewing_now: LiveViewer[] }
export type Heartbeat = { position: number; duration: number; playing: boolean; orientation?: ReelOrientation }

const ANON_KEY = 'twual_anon_id'
/** Stable random id for logged-out viewers, sent as X-Twual-Anon. */
export function anonId(): string {
  try {
    let value = window.localStorage.getItem(ANON_KEY)
    if (!value || !/^[A-Za-z0-9_-]{8,64}$/.test(value)) { value = (crypto.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`).replace(/[^A-Za-z0-9_-]/g, ''); window.localStorage.setItem(ANON_KEY, value) }
    return value
  } catch { return 'anon-unavailable' }
}
/** Auth header when signed in, anonymous id header always (the server uses whichever applies). */
export const viewerHeaders = (): HeadersInit => ({ ...(session.access() ? auth() : {}), 'X-Twual-Anon': anonId() })
const qs = (params: Record<string, string | number | undefined | null>) => { const search = new URLSearchParams(); Object.entries(params).forEach(([key, value]) => { if (value !== undefined && value !== null && value !== '') search.set(key, String(value)) }); const text = search.toString(); return text ? `?${text}` : '' }

export const reelsApi = {
  // Feed (signed in or not)
  feed: (cursor?: string | null, limit = 10) => request<ReelFeedPage>(`/reels${qs({ cursor, limit })}`, { headers: viewerHeaders() }),
  get: (id: string) => request<Reel>(`/reels/${id}`, { headers: viewerHeaders() }),
  // Watch tracking
  startWatch: (reelId: string, body: { orientation: ReelOrientation; device?: string }) => request<{ session_id: string }>(`/reels/${reelId}/watch`, { method: 'POST', headers: viewerHeaders(), body: JSON.stringify(body) }),
  /** Send every ~5s while the player is visible. 429 means too fast (min 2s apart); 409 means the session ended. */
  heartbeat: (sessionId: string, body: Heartbeat) => request<{ status: string; seconds_watched: number; completed: boolean }>(`/watch/${sessionId}/heartbeat`, { method: 'POST', headers: viewerHeaders(), body: JSON.stringify(body) }),
  end: (sessionId: string, body: Partial<Heartbeat> = {}) => request<{ status: string; seconds_watched: number; completed: boolean }>(`/watch/${sessionId}/end`, { method: 'POST', headers: viewerHeaders(), body: JSON.stringify(body) }),
  /** For pagehide/visibilitychange: sendBeacon cannot set headers, so identity travels in the text/plain body. */
  endBeacon: (sessionId: string, body: Partial<Heartbeat> = {}): boolean => {
    const payload = JSON.stringify({ ...body, anon_id: anonId(), access_token: session.access() || undefined })
    try { if (navigator.sendBeacon?.(`${API_URL}/watch/${sessionId}/end`, new Blob([payload], { type: 'text/plain' }))) return true } catch { /* fall through */ }
    void fetch(`${API_URL}/watch/${sessionId}/end`, { method: 'POST', body: payload, headers: { 'Content-Type': 'text/plain' }, keepalive: true }).catch(() => undefined)
    return false
  },
  /** Instagram reels cannot be embedded with tracking: record the tap, then open source_url. */
  openExternal: (reelId: string) => request<{ status: string }>(`/reels/${reelId}/open-external`, { method: 'POST', headers: viewerHeaders() }),
  // Source (organisation) management
  submit: (sourceId: string, body: ReelSubmit) => request<ManagedReel>(`/sources/${sourceId}/reels`, { method: 'POST', headers: auth(), body: JSON.stringify(body) }),
  listForSource: (sourceId: string) => request<ManagedReel[]>(`/sources/${sourceId}/reels`, { headers: auth() }),
  update: (sourceId: string, reelId: string, body: ReelUpdate) => request<ManagedReel>(`/sources/${sourceId}/reels/${reelId}`, { method: 'PATCH', headers: auth(), body: JSON.stringify(body) }),
  remove: (sourceId: string, reelId: string) => request<void>(`/sources/${sourceId}/reels/${reelId}`, { method: 'DELETE', headers: auth() }),
  sourceAnalytics: (sourceId: string) => request<SourceReelAnalytics>(`/sources/${sourceId}/reels/analytics`, { headers: auth() }),
  // Analytics (admin, or the owning org's analyst role or above)
  reelViewers: (reelId: string, limit = 50, offset = 0) => request<ReelViewers>(`/reels/${reelId}/viewers${qs({ limit, offset })}`, { headers: auth() }),
  opportunityViewers: (opportunityId: string, limit = 50, offset = 0) => request<OpportunityViewers>(`/opportunities/${opportunityId}/viewers${qs({ limit, offset })}`, { headers: auth() }),
  // Admin
  adminSubmit: (body: AdminReelSubmit) => request<ManagedReel>('/admin/reels', { method: 'POST', headers: auth(), body: JSON.stringify(body) }),
  adminList: (status?: ReelStatus) => request<ManagedReel[]>(`/admin/reels${qs({ status })}`, { headers: auth() }),
  adminUpdate: (reelId: string, body: ReelUpdate) => request<ManagedReel>(`/admin/reels/${reelId}`, { method: 'PATCH', headers: auth(), body: JSON.stringify(body) }),
  adminRemove: (reelId: string) => request<void>(`/admin/reels/${reelId}`, { method: 'DELETE', headers: auth() }),
  approve: (reelId: string) => request<ManagedReel>(`/admin/reels/${reelId}/approve`, { method: 'POST', headers: auth() }),
  reject: (reelId: string, reason: string) => request<ManagedReel>(`/admin/reels/${reelId}/reject`, { method: 'POST', headers: auth(), body: JSON.stringify({ reason }) }),
  live: () => request<AdminLive>('/admin/live', { headers: auth() }),
}
