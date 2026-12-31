// Admin console clients (workstream G). Backend: app/routers/admin.py (C), reels/live/collections (D, C).
import { auth, pageQuery, request, type ApiPage, type Opportunity } from '../api'
import type { ManagedReel, OrgEvidence, OrgInvitation, OrgMember, Org, OrgStatus, ReelOrientation, ReelStatus } from './orgs'

export type AdminOrg = Org & { members: OrgMember[]; evidence: OrgEvidence[]; pending_invitations?: OrgInvitation[]; domain_match: boolean; counts: { opportunities: number; published: number; reels: number } }
export type AdminOrgInvite = { name: string; organisation_type: string; website?: string; owner_email: string; contact_email?: string; verify?: boolean }
export type AdminOpportunity = Opportunity & { share_code?: string; sponsored?: boolean; organisation?: { id: string; name: string; slug?: string | null; verified?: boolean } | null; organisation_id?: string | null; created_at?: string | null }

export type LiveWatcher = { user_id: string | null; full_name: string | null; reel: { id: string; title: string }; position: number; last_heartbeat_at: string }
export type LiveViewer = { user_id: string | null; full_name: string | null; opportunity?: { id: string; title: string }; source?: string; at?: string; last_seen?: string }
export type AdminLive = { watching_now: LiveWatcher[]; viewing_now: LiveViewer[] }

export type CollectionKind = 'bucket' | 'weekly_top'
/** Items may come back as opportunity payloads or as {opportunity_id, position, opportunity}. normaliseItems handles both. */
export type CollectionItem = { opportunity_id?: string; position?: number; opportunity?: AdminOpportunity | null } & Partial<AdminOpportunity>
export type Collection = { id: string; slug: string; title: string; description: string | null; kind: CollectionKind; published: boolean; starts_at: string | null; ends_at: string | null; items: CollectionItem[] }
export type CollectionInput = { slug: string; title: string; description?: string | null; kind: CollectionKind; published: boolean; starts_at?: string | null; ends_at?: string | null }
export const normaliseItems = (items: CollectionItem[] = []): Array<{ id: string; title: string; category?: string; deadline?: string | null; org?: string }> => [...items].sort((a, b) => (a.position ?? 0) - (b.position ?? 0)).map(item => { const op = item.opportunity ?? (item.title ? item as AdminOpportunity : null); return { id: item.opportunity_id ?? op?.id ?? '', title: op?.title ?? 'Opportunity', category: op?.category, deadline: op?.deadline ?? null, org: op?.organisation?.name ?? op?.source?.name } }).filter(item => item.id)

export type TrustReport = { id: string; opportunity_id: string; reason: string; details: string | null; status: string; resolution: string | null; created_at?: string | null; opportunity?: { id: string; title: string } | null }
export type ReportResolution = 'reviewed' | 'pause' | 'remove'

const json = (body: unknown) => JSON.stringify(body)
const post = <T,>(path: string, body?: unknown) => request<T>(path, { method: 'POST', headers: auth(), ...(body === undefined ? {} : { body: json(body) }) })

export const adminApi = {
  // Organisations (C)
  orgs: (status?: OrgStatus | '') => request<AdminOrg[]>(`/admin/organisations${status ? `?status=${status}` : ''}`, { headers: auth() }),
  inviteOrg: (body: AdminOrgInvite) => post<AdminOrg & { invitation?: OrgInvitation }>('/admin/organisations', body),
  verifyOrg: (id: string) => post<AdminOrg>(`/admin/organisations/${id}/verify`),
  rejectOrg: (id: string, reason: string) => post<AdminOrg>(`/admin/organisations/${id}/reject`, { reason }),
  suspendOrg: (id: string, reason: string) => post<AdminOrg>(`/admin/organisations/${id}/suspend`, { reason }),
  reinstateOrg: (id: string) => post<AdminOrg>(`/admin/organisations/${id}/reinstate`),
  // Opportunities
  reviews: (offset = 0) => request<ApiPage<AdminOpportunity>>(`/admin/reviews?${pageQuery(offset)}`, { headers: auth() }),
  /** The admin catalogue, 20 at a time, searched on the server. */
  opportunities: (status: 'published' | 'pending_review', q: string, offset = 0) => request<ApiPage<AdminOpportunity>>(`/admin/opportunities?${pageQuery(offset, { status, q: q.trim() || undefined })}`, { headers: auth() }),
  approveOpportunity: (id: string) => post<AdminOpportunity>(`/admin/opportunities/${id}/approve`),
  rejectOpportunity: (id: string, reason: string) => post<AdminOpportunity>(`/admin/opportunities/${id}/reject`, { reason }),
  setSponsored: (id: string, sponsored: boolean) => post<{ id: string; sponsored: boolean }>(`/admin/opportunities/${id}/sponsored`, { sponsored }),
  // Reels (D)
  reels: (status?: ReelStatus | '') => request<ManagedReel[]>(`/admin/reels${status ? `?status=${status}` : ''}`, { headers: auth() }),
  addReel: (body: { url: string; organisation_id?: string; title?: string; caption?: string; orientation?: ReelOrientation; opportunity_id?: string; tags?: string[] }) => post<ManagedReel>('/admin/reels', body),
  approveReel: (id: string) => post<ManagedReel>(`/admin/reels/${id}/approve`),
  rejectReel: (id: string, reason: string) => post<ManagedReel>(`/admin/reels/${id}/reject`, { reason }),
  live: () => request<AdminLive>('/admin/live', { headers: auth() }),
  // Collections
  collections: () => request<Collection[]>('/admin/collections', { headers: auth() }),
  createCollection: (body: CollectionInput) => post<Collection>('/admin/collections', body),
  updateCollection: (id: string, body: Partial<CollectionInput>) => request<Collection>(`/admin/collections/${id}`, { method: 'PATCH', headers: auth(), body: json(body) }),
  deleteCollection: (id: string) => request<void>(`/admin/collections/${id}`, { method: 'DELETE', headers: auth() }),
  setCollectionItems: (id: string, opportunity_ids: string[]) => request<Collection>(`/admin/collections/${id}/items`, { method: 'PUT', headers: auth(), body: json({ opportunity_ids }) }),
  // Reports (existing)
  reports: () => request<TrustReport[]>('/admin/reports', { headers: auth() }),
  resolveReport: (id: string, resolution: ReportResolution) => post<TrustReport>(`/admin/reports/${id}/resolve`, { resolution }),
}
