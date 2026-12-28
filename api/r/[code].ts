// Crawler link preview for /r/{code} (workstream D). See ../_og.ts.
import { handleOg, type VercelLikeRequest, type VercelLikeResponse } from '../_og.js'

export default async function handler(req: VercelLikeRequest, res: VercelLikeResponse): Promise<void> {
  await handleOg(req, res, 'reel')
}
