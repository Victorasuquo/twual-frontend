// Link-preview HTML for crawlers (workstream D). Files starting with "_" are not deployed as
// functions; s/[code].ts, o/[code].ts and r/[code].ts import this helper.
//
// vercel.json sends /s/*, /o/* and /r/* here ONLY for crawler user agents (see
// vercel.rewrites.d.json); people always get the SPA. The backend's GET /public/og/{code}
// supplies {title, description, image, url, target_type, share_code, target_url}.

// Minimal request/response shapes so this compiles without @vercel/node or @types/node.
export type VercelLikeRequest = { query?: Record<string, string | string[] | undefined>; url?: string; headers?: Record<string, string | string[] | undefined> }
export type VercelLikeResponse = { status(code: number): VercelLikeResponse; setHeader(name: string, value: string): void; send(body: string): void; end(body?: string): void }
export type OgKind = 'share' | 'opportunity' | 'reel'
type OgMeta = { title: string; description: string; image: string; url: string; target_type: 'opportunity' | 'reel'; share_code: string; target_url: string }

const CODE = /^[A-Za-z0-9]{4,16}$/
const env = (): Record<string, string | undefined> => ((globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env) ?? {}

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"'`]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' })[char] as string)
}

function apiBase(): string {
  const base = env().API_URL || env().VITE_API_URL || ''
  return base.replace(/\/+$/, '')
}

function codeFrom(req: VercelLikeRequest): string {
  const raw = req.query?.code
  const value = Array.isArray(raw) ? raw[0] : raw
  if (value) return value
  const match = /\/([A-Za-z0-9]+)\/?(?:\?.*)?$/.exec(req.url ?? '')
  return match ? match[1] : ''
}

/** Only http(s) URLs survive; anything else falls back. */
function safeUrl(value: string | undefined, fallback: string): string {
  try { const url = new URL(value ?? ''); return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : fallback } catch { return fallback }
}

async function fetchOg(code: string, kind: OgKind): Promise<OgMeta | null> {
  const base = apiBase()
  if (!base || !CODE.test(code)) return null
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 4000)
  try {
    const response = await fetch(`${base}/public/og/${encodeURIComponent(code)}?kind=${kind}`, { signal: controller.signal, headers: { Accept: 'application/json' } })
    if (!response.ok) return null
    const data = await response.json() as Partial<OgMeta>
    if (!data || typeof data.title !== 'string' || (data.target_type !== 'opportunity' && data.target_type !== 'reel') || typeof data.share_code !== 'string' || !CODE.test(data.share_code)) return null
    return data as OgMeta
  } catch { return null } finally { clearTimeout(timer) }
}

export function renderPage(meta: OgMeta, redirectPath: string | null): string {
  const canonical = safeUrl(meta.url, '/')
  const image = safeUrl(meta.image, '')
  const title = escapeHtml(meta.title)
  const description = escapeHtml(meta.description || '')
  const tags = [
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="Twual">`,
    `<meta property="og:title" content="${title}">`,
    `<meta property="og:description" content="${description}">`,
    `<meta property="og:url" content="${escapeHtml(canonical)}">`,
    image ? `<meta property="og:image" content="${escapeHtml(image)}">` : '',
    image ? `<meta property="og:image:alt" content="${title}">` : '',
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${title}">`,
    `<meta name="twitter:description" content="${description}">`,
    image ? `<meta name="twitter:image" content="${escapeHtml(image)}">` : '',
    `<meta name="description" content="${description}">`,
    `<link rel="canonical" href="${escapeHtml(canonical)}">`,
  ].filter(Boolean).join('\n    ')
  // JSON.stringify output is made safe for an inline <script> by escaping "<".
  const redirect = redirectPath ? `\n    <meta http-equiv="refresh" content="0;url=${escapeHtml(redirectPath)}">\n    <script>window.location.replace(${JSON.stringify(redirectPath).replace(/</g, '\\u003c')})</script>` : ''
  const href = escapeHtml(redirectPath ?? canonical)
  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${title} | Twual</title>
    ${tags}${redirect}
  </head>
  <body>
    <main>
      <h1>${title}</h1>
      <p>${description}</p>
      <p><a href="${href}">Open on Twual</a></p>
    </main>
  </body>
</html>`
}

function redirectHome(res: VercelLikeResponse): void {
  res.status(302)
  res.setHeader('Location', '/')
  res.setHeader('Cache-Control', 'public, s-maxage=60')
  res.end()
}

/**
 * kind "share": /s/{code} resolves a share link and redirects to /o/{share_code} or /r/{share_code}.
 * kind "opportunity"/"reel": /o/{share_code} and /r/{share_code} are canonical, so no redirect
 * (a redirect to itself would loop for crawlers that run JavaScript).
 */
export async function handleOg(req: VercelLikeRequest, res: VercelLikeResponse, kind: OgKind): Promise<void> {
  const meta = await fetchOg(codeFrom(req), kind)
  if (!meta) return redirectHome(res)
  const redirectPath = kind === 'share' ? `/${meta.target_type === 'opportunity' ? 'o' : 'r'}/${meta.share_code}` : null
  res.status(200)
  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600')
  res.setHeader('X-Robots-Tag', kind === 'share' ? 'noindex' : 'index, follow')
  res.send(renderPage(meta, redirectPath))
}
