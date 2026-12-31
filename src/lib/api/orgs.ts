// Organisation (Source) portal and public profile clients (workstream G).
// Backend: app/routers/sources.py and app/routers/public.py (workstream C), reels and viewers (workstream D).
import { auth, pageQuery, request, type ApiPage, type Opportunity } from '../api'

export type OrgType = 'university' | 'foundation' | 'company' | 'ngo' | 'government' | 'accelerator' | 'other'
export const ORG_TYPES: Array<[OrgType, string]> = [['university', 'University'], ['foundation', 'Foundation'], ['company', 'Company'], ['ngo', 'NGO'], ['government', 'Government'], ['accelerator', 'Accelerator'], ['other', 'Other']]
export const orgTypeLabel = (value: string | null | undefined) => ORG_TYPES.find(([key]) => key === value?.toLowerCase())?.[1] ?? (value ? value.charAt(0).toUpperCase() + value.slice(1).replaceAll('_', ' ') : 'Organisation')

export type OrgSocialKey = 'website' | 'linkedin' | 'x' | 'instagram' | 'facebook' | 'youtube'
export type OrgSocials = Partial<Record<OrgSocialKey, string>>
export type OrgStatus = 'pending' | 'active' | 'suspended' | 'rejected'
export type MemberRole = 'owner' | 'admin' | 'editor' | 'analyst'
export type Org = {
  id: string; slug: string | null; name: string; organisation_type: string; description: string | null; website: string | null; country: string | null;
  contact_email: string | null; socials: OrgSocials; logo_url: string | null; banner_url: string | null; verified: boolean; verification_tier: string;
  status: OrgStatus; verified_at: string | null; created_at: string | null; role?: MemberRole;
  /** Optional: the latest admin note when an org is rejected or suspended. */
  status_reason?: string | null; suspension_reason?: string | null; rejection_reason?: string | null; verification_status?: string
}
export const orgReason = (org: Org) => org.status_reason || org.suspension_reason || org.rejection_reason || null
export type OrgCreate = { name: string; organisation_type: string; website?: string }
export type OrgUpdate = Partial<Pick<Org, 'name' | 'organisation_type' | 'description' | 'website' | 'country' | 'contact_email' | 'socials'>>

export type EvidenceType = 'cac' | 'institutional_website' | 'staff_page' | 'staff_id' | 'other'
export const EVIDENCE_TYPES: Array<[EvidenceType, string, string]> = [
  ['cac', 'Registration certificate', 'CAC or equivalent registration number, or a link to the certificate.'],
  ['institutional_website', 'Official page linking to Twual', 'A page on your official website that mentions or links to your Twual profile.'],
  ['staff_page', 'Staff or team page', 'A page on your official website that lists you as staff.'],
  ['staff_id', 'Staff ID', 'A link to a scan of your staff ID card.'],
  ['other', 'Something else', 'Any other public proof that you represent this organisation.'],
]
export const evidenceLabel = (value: string) => EVIDENCE_TYPES.find(([key]) => key === value)?.[1] ?? value.replaceAll('_', ' ')
export type OrgEvidence = { id: string; evidence_type: string; reference: string; status: string; created_at?: string | null; file_name?: string | null; file_url?: string | null }

export type OrgMember = { user_id: string; email: string; full_name: string; role: MemberRole }
export type OrgInvitation = { id: string; email: string; role: MemberRole; status: string; expires_at: string | null; created_at?: string | null; invite_token?: string }
export type InvitationPreview = { id: string; email: string; role: MemberRole; status: string; expires_at: string | null; organisation: { id: string; name: string; slug: string | null; logo_url: string | null; verified: boolean } | null }

export type OrgOpportunity = Opportunity & { share_code?: string; sponsored?: boolean; published_at?: string | null; created_at?: string | null; review_note?: string | null }
export type OpportunityInput = { title: string; summary: string; category: string; location: string; application_url: string; source_url: string; deadline?: string | null; benefits: string[]; eligibility: Record<string, unknown> }
export type SourceAnalytics = { organisation_id: string; totals: Record<string, number>; by_opportunity: Record<string, Record<string, number>>; status_counts?: Record<string, number>; top?: { id: string; title: string; status: OrgOpportunity['status']; stats: Record<string, number> }[]; unique_viewers?: number; by_opportunity_unique?: Record<string, number> }

// Reels (mirrors workstream D's src/lib/api/reels.ts so this module compiles on its own).
export type ReelProvider = 'youtube' | 'instagram'
export type ReelOrientation = 'portrait' | 'landscape'
export type ReelStatus = 'pending' | 'published' | 'rejected'
export type ReelOrganisation = { id: string; name: string; slug: string | null; logo_url: string | null; verified: boolean }
export type Reel = {
  id: string; share_code: string; provider: ReelProvider; provider_video_id: string; embed_url: string | null; source_url: string; thumbnail_url: string | null;
  orientation: ReelOrientation; title: string; caption: string | null; tags: string[]; organisation: ReelOrganisation | null;
  opportunity: { id: string; title: string; share_code: string; deadline: string | null; category: string } | null; stats: { views: number; watchers_now: number }
}
export type ManagedReel = Reel & { status: ReelStatus; published_at: string | null; created_at: string | null; review_note: string | null }
export type ReelSubmit = { url: string; title?: string; caption?: string; orientation?: ReelOrientation; opportunity_id?: string; tags?: string[] }
export type ReelAggregate = { reel_id: string; title: string; status: ReelStatus; provider: ReelProvider; views: number; unique_viewers: number; total_watch_seconds: number; avg_watch_seconds: number; completion_rate: number; watchers_now: number; external_opens?: number }
export type SourceReelAnalytics = { organisation_id: string; totals: { reels: number; views: number; total_watch_seconds: number; watchers_now: number }; reels: ReelAggregate[] }

// Viewers (D)
export type OpportunityViewer = { user_id: string; full_name: string; email?: string | null; first_seen: string; last_seen: string; views: number; sources: string[] }
export type OpportunityViewers = { total_views: number; unique_viewers: number; viewers: OpportunityViewer[] }
export type ReelViewer = { user_id: string | null; full_name: string | null; anon?: boolean; seconds_watched?: number; max_position?: number; completed?: boolean; last_seen?: string; email?: string | null; views?: number }
export type ReelViewers = { views: number; unique_viewers: number; total_watch_seconds: number; avg_watch_seconds: number; completion_rate: number; watchers_now: number; external_opens?: number; viewers: ReelViewer[] }

// Taxonomy (F). Categories may arrive as strings or {slug,label} objects.
export type TaxonomyCategory = { slug: string; label: string }
export const FALLBACK_CATEGORIES: TaxonomyCategory[] = ['Scholarship', 'Fellowship', 'Job', 'Internship', 'Graduate Programme', 'Grant', 'Accelerator', 'Competition', 'Hackathon', 'Training', 'Research', 'Conference', 'Volunteering', 'Exchange', 'Funding'].map(label => ({ slug: label.toLowerCase().replaceAll(' ', '-'), label }))

// Public profile (C)
/** Logged-out profile cards are teasers: no application details or share code. */
export type PublicOpportunity = Pick<Opportunity, 'id' | 'title' | 'category' | 'location' | 'deadline' | 'summary'> & { locked: true }
export type PublicOrg = Omit<Org, 'role' | 'contact_email' | 'status'> & { contact_email?: string | null; opportunities: PublicOpportunity[]; opportunities_next_offset?: number | null; opportunities_total?: number | null; reels: Reel[] }

const json = (body: unknown) => JSON.stringify(body)
const qs = (params: Record<string, string | number | undefined | null>) => { const search = new URLSearchParams(); Object.entries(params).forEach(([key, value]) => { if (value !== undefined && value !== null && value !== '') search.set(key, String(value)) }); const text = search.toString(); return text ? `?${text}` : '' }
const upload = <T,>(path: string, file: Blob, filename: string) => { const form = new FormData(); form.append('file', file, filename); return request<T>(path, { method: 'POST', headers: auth(), body: form }) }

export const orgsApi = {
  /** 403 when the signed-in user's email is not verified yet. */
  create: (body: OrgCreate) => request<Org>('/sources/onboarding', { method: 'POST', headers: auth(), body: json(body) }),
  mine: () => request<Org[]>('/sources/mine', { headers: auth() }),
  get: (id: string) => request<Org>(`/sources/${id}`, { headers: auth() }),
  update: (id: string, body: OrgUpdate) => request<Org>(`/sources/${id}`, { method: 'PATCH', headers: auth(), body: json(body) }),
  uploadLogo: (id: string, file: Blob, filename = 'logo.jpg') => upload<Org>(`/sources/${id}/logo`, file, filename),
  uploadBanner: (id: string, file: Blob, filename = 'banner.jpg') => upload<Org>(`/sources/${id}/banner`, file, filename),
  evidence: (id: string) => request<OrgEvidence[]>(`/sources/${id}/evidence`, { headers: auth() }),
  /** Returns only {id, status}. */
  addEvidence: (id: string, body: { evidence_type: EvidenceType; reference: string }) => request<Pick<OrgEvidence, 'id' | 'status'>>(`/sources/${id}/evidence`, { method: 'POST', headers: auth(), body: json(body) }),
  members: (id: string) => request<OrgMember[]>(`/sources/${id}/members`, { headers: auth() }),
  invite: (id: string, body: { email: string; role: MemberRole }) => request<OrgInvitation>(`/sources/${id}/members/invite`, { method: 'POST', headers: auth(), body: json(body) }),
  invitations: (id: string) => request<OrgInvitation[]>(`/sources/${id}/invitations`, { headers: auth() }),
  revokeInvitation: (id: string, invitationId: string) => request<void>(`/sources/${id}/invitations/${invitationId}`, { method: 'DELETE', headers: auth() }),
  /** Works signed out; needs the emailed token. */
  previewInvitation: (invitationId: string, token: string) => request<InvitationPreview>(`/sources/invitations/${encodeURIComponent(invitationId)}?token=${encodeURIComponent(token)}`),
  /** Returns the updated member list. */
  updateMember: (id: string, userId: string, role: MemberRole) => request<OrgMember[]>(`/sources/${id}/members/${userId}`, { method: 'PATCH', headers: auth(), body: json({ role }) }),
  removeMember: (id: string, userId: string) => request<void>(`/sources/${id}/members/${userId}`, { method: 'DELETE', headers: auth() }),
  acceptInvitation: (invitationId: string, token: string) => request<{ status: string; organisation_id: string }>(`/sources/invitations/${encodeURIComponent(invitationId)}/accept`, { method: 'POST', headers: auth(), body: json({ token }) }),
  opportunities: (id: string, offset = 0, status?: string) => request<ApiPage<OrgOpportunity> & { status_counts?: Record<string, number> | null }>(`/sources/${id}/opportunities?${pageQuery(offset, { status })}`, { headers: auth() }),
  createOpportunity: (id: string, body: OpportunityInput) => request<OrgOpportunity>(`/sources/${id}/opportunities`, { method: 'POST', headers: auth(), body: json(body) }),
  updateOpportunity: (id: string, opportunityId: string, body: Partial<OpportunityInput>) => request<OrgOpportunity>(`/sources/${id}/opportunities/${opportunityId}`, { method: 'PATCH', headers: auth(), body: json(body) }),
  /** A verified org's submit publishes immediately; otherwise the post goes to pending_review. */
  submitOpportunity: (id: string, opportunityId: string) => request<OrgOpportunity>(`/sources/${id}/opportunities/${opportunityId}/submit`, { method: 'POST', headers: auth() }),
  pauseOpportunity: (id: string, opportunityId: string) => request<{ status: string; opportunity_id: string }>(`/sources/${id}/opportunities/${opportunityId}/pause`, { method: 'POST', headers: auth() }),
  analytics: (id: string) => request<SourceAnalytics>(`/sources/${id}/analytics`, { headers: auth() }),
  reels: (id: string) => request<ManagedReel[]>(`/sources/${id}/reels`, { headers: auth() }),
  submitReel: (id: string, body: ReelSubmit) => request<ManagedReel>(`/sources/${id}/reels`, { method: 'POST', headers: auth(), body: json(body) }),
  updateReel: (id: string, reelId: string, body: Partial<ReelSubmit>) => request<ManagedReel>(`/sources/${id}/reels/${reelId}`, { method: 'PATCH', headers: auth(), body: json(body) }),
  removeReel: (id: string, reelId: string) => request<void>(`/sources/${id}/reels/${reelId}`, { method: 'DELETE', headers: auth() }),
  reelAnalytics: (id: string) => request<SourceReelAnalytics>(`/sources/${id}/reels/analytics`, { headers: auth() }),
  opportunityViewers: (opportunityId: string, limit = 100) => request<OpportunityViewers>(`/opportunities/${opportunityId}/viewers${qs({ limit })}`, { headers: auth() }),
  reelViewers: (reelId: string, limit = 100) => request<ReelViewers>(`/reels/${reelId}/viewers${qs({ limit })}`, { headers: auth() }),
  /** Falls back to a static list when /taxonomy is not deployed. */
  categories: async (): Promise<TaxonomyCategory[]> => {
    try {
      const data = await request<{ categories?: Array<string | { slug?: string; label?: string; name?: string }> } | Array<string | { slug?: string; label?: string }>>('/taxonomy')
      const list = Array.isArray(data) ? data : data.categories ?? []
      const parsed = list.map(item => typeof item === 'string' ? { slug: item.toLowerCase().replaceAll(' ', '-'), label: item } : { slug: item.slug ?? '', label: (item.label ?? ('name' in item ? String(item.name ?? '') : '')) || item.slug || '' }).filter(item => item.label)
      return parsed.length ? parsed : FALLBACK_CATEGORIES
    } catch { return FALLBACK_CATEGORIES }
  },
  publicProfile: (slug: string) => request<PublicOrg>(`/public/orgs/${encodeURIComponent(slug)}`),
  publicOpportunities: (slug: string, offset: number) => request<ApiPage<PublicOpportunity>>(`/public/orgs/${encodeURIComponent(slug)}/opportunities?${pageQuery(offset)}`),
}

/** Client-side parse of a reel URL, used only for the live preview. The server is the source of truth. */
export function parseReelUrl(raw: string): { provider: ReelProvider; id: string; thumbnail: string | null; portrait: boolean } | null {
  let url: URL
  try { url = new URL(raw.trim()) } catch { return null }
  const host = url.hostname.replace(/^www\.|^m\./, '')
  const ytId = (value: string | null | undefined) => value && /^[A-Za-z0-9_-]{11}$/.test(value) ? value : null
  if (host === 'youtu.be') { const id = ytId(url.pathname.split('/')[1]); return id ? { provider: 'youtube', id, thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, portrait: false } : null }
  if (host === 'youtube.com' || host === 'youtube-nocookie.com' || host === 'music.youtube.com') {
    const parts = url.pathname.split('/').filter(Boolean)
    const id = parts[0] === 'watch' ? ytId(url.searchParams.get('v')) : ['shorts', 'embed', 'live', 'v'].includes(parts[0]) ? ytId(parts[1]) : null
    return id ? { provider: 'youtube', id, thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, portrait: parts[0] === 'shorts' } : null
  }
  if (host === 'instagram.com') { const parts = url.pathname.split('/').filter(Boolean); const index = parts.findIndex(part => ['reel', 'reels', 'p', 'tv'].includes(part)); const id = index >= 0 ? parts[index + 1] : null; return id && /^[A-Za-z0-9_-]{5,40}$/.test(id) ? { provider: 'instagram', id, thumbnail: null, portrait: true } : null }
  return null
}
