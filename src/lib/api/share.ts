// Share links (workstream D). Backend: app/routers/public.py.
import { auth, request } from '../api'
import { session } from '../session'

export type ShareTargetType = 'opportunity' | 'reel'
export type ShareChannel = 'copy' | 'whatsapp' | 'native' | 'twitter' | 'x' | 'facebook' | 'linkedin' | 'telegram' | 'email' | 'sms' | 'other'
/** url is the short link to hand out (FRONTEND_URL/s/{code}); target_url is the canonical page (/o/{share_code} or /r/{share_code}). */
export type ShareLink = { code: string; url: string; target_url: string; target_type: ShareTargetType; share_code: string }
export type ResolvedShare = { target_type: ShareTargetType; share_code: string; target_url: string }

export const shareApi = {
  /** Works signed in or not. The same sharer + target + channel reuses one link. */
  create: (target_type: ShareTargetType, target_id: string, channel?: ShareChannel) => request<ShareLink>('/share', { method: 'POST', headers: session.access() ? auth() : {}, body: JSON.stringify({ target_type, target_id, channel }) }),
  /** Used by the /s/{code} page: counts one open and returns where to go. 404 when the target is no longer public. */
  resolve: (code: string) => request<ResolvedShare>(`/public/s/${encodeURIComponent(code)}`),
}
