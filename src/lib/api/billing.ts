import { auth, request } from '../api'

/** Daily opportunity allowance from GET /me/quota. limit/remaining are null on Twual Pro (unlimited). */
export type Quota = { plan: 'free' | 'pro'; limit: number | null; used: number; remaining: number | null; resets_at: string }

export const PRO_PLAN_CODE = 'twual_pro'

export const billingApi = {
  getQuota: (token = '') => request<Quota>('/me/quota', { headers: auth(token) }),
}
