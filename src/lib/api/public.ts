// Logged-out public payloads (workstream D). Backend: app/routers/public.py.
import { auth, request, type Opportunity } from '../api'
import { session } from '../session'
import type { Reel } from './reels'

export type PublicOrganisation = { id: string; name: string; slug: string | null; logo_url: string | null; verified: boolean }
/** Same card contract as the Line, without fit score or user data (fit_score/fit_reason are null, is_locked false). */
export type PublicOpportunity = Opportunity & { share_code: string; organisation: PublicOrganisation | null }
export type SiteMetrics = { lines: string[]; fetched_at: string | null; source: 'sheet' | 'cache' }
export type OgMeta = { title: string; description: string; image: string; url: string; target_type: 'opportunity' | 'reel'; share_code: string; target_url: string }

export const publicApi = {
  /** Always viewable from a shared link. When signed in the view is recorded (source "share"). 404 when not published. */
  opportunity: (shareCode: string) => request<PublicOpportunity>(`/public/opportunities/${encodeURIComponent(shareCode)}`, { headers: session.access() ? auth() : {} }),
  /** Signed in: the full reel. Logged out: a preview (requires_sign_in) without the playable video. */
  reel: (shareCode: string) => request<Reel>(`/public/reels/${encodeURIComponent(shareCode)}`, { headers: session.access() ? auth() : {} }),
  /** Landing hero rotator lines from the Google Sheet (cached server-side; Cache-Control max-age=3600). */
  siteMetrics: () => request<SiteMetrics>('/public/site-metrics'),
  og: (code: string, kind: 'share' | 'opportunity' | 'reel' = 'share') => request<OgMeta>(`/public/og/${encodeURIComponent(code)}?kind=${kind}`),
}
