// Notification + email-preference client (workstream B). Mirrors app/routers/notifications.py.
import { auth, request } from '../api'
import type { Notification } from '../api'

export type { Notification }
export type EmailPreferences = { transactional: boolean; opportunity_digest: boolean; deadline_reminders: boolean; source_updates: boolean }
export type EmailPreferenceKey = 'opportunity_digest' | 'deadline_reminders' | 'source_updates'
export type NotificationQuery = { unreadOnly?: boolean; limit?: number; before?: string }

export const notificationsApi = {
  list: (query: NotificationQuery = {}) => {
    const params = new URLSearchParams()
    if (query.unreadOnly) params.set('unread_only', 'true')
    if (query.limit) params.set('limit', String(query.limit))
    if (query.before) params.set('before', query.before)
    const qs = params.toString()
    return request<Notification[]>(`/notifications${qs ? `?${qs}` : ''}`, { headers: auth() })
  },
  unreadCount: () => request<{ count: number }>('/notifications/unread-count', { headers: auth() }),
  markRead: (id: string) => request<Notification>(`/notifications/${encodeURIComponent(id)}/read`, { method: 'POST', headers: auth() }),
  markAllRead: () => request<{ updated: number }>('/notifications/read-all', { method: 'POST', headers: auth() }),
  getPreferences: () => request<EmailPreferences>('/me/email-preferences', { headers: auth() }),
  updatePreferences: (changes: Partial<Record<EmailPreferenceKey, boolean>>) => request<EmailPreferences & { status: string }>('/me/email-preferences', { method: 'PATCH', headers: auth(), body: JSON.stringify(changes) }),
}

/** Where a notification should take the Runner: data.link, else its opportunity share page, else /app. */
export function notificationTarget(item: Notification): string {
  const data = item.data ?? {}
  const link = typeof data.link === 'string' ? data.link : ''
  if (link.startsWith('/') && !link.startsWith('//')) return link
  if (/^https?:\/\//i.test(link)) { try { const url = new URL(link); if (url.origin === window.location.origin) return url.pathname + url.search + url.hash } catch { /* fall through */ } }
  if (typeof data.share_code === 'string' && /^[A-Za-z0-9]+$/.test(data.share_code)) return `/o/${data.share_code}`
  return '/app'
}
