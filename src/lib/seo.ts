// Per-page description, canonical URL and robots for crawlers (Google and Bing run the page's
// JavaScript). Twual is for people everywhere, so the copy never limits it to one country.
export const SITE = 'https://twual.com'

export const DEFAULT_DESCRIPTION = 'Twual is a personalised opportunity feed for people everywhere. Get a Line of verified scholarships, jobs, fellowships, grants and internships from around the world, matched to your profile. Free to start. No payment to apply, ever.'

const DESCRIPTIONS: Record<string, string> = {
  '/': DEFAULT_DESCRIPTION,
  '/pricing': 'Start free with 5 opportunities a day, or go unlimited with Twual Pro. Verified scholarships, jobs, fellowships, grants and internships from around the world, matched to you.',
  '/organisations': 'Post scholarships, jobs, fellowships and grants on Twual and reach people worldwide who match your criteria. Verified organisations publish straight away.',
  '/reels': 'Short videos on scholarships, jobs, fellowships and grants open to people around the world, from the organisations that offer them.',
  '/stories': 'Stories from people around the world who found scholarships, jobs and fellowships through Twual.',
  '/trust': 'How Twual verifies every organisation and opportunity, and why no listing on Twual will ever ask you to pay to apply.',
  '/contact': 'Contact Twual at hello@twual.com.',
  '/privacy': 'How Twual collects, uses and protects your personal data.',
  '/terms': 'The terms for using Twual and Twual Pro.',
  '/refunds': 'How Twual Pro billing, cancellation and refunds work.',
}

// Signed-in, account and token pages: never indexed.
const PRIVATE_PREFIXES = ['/app', '/admin', '/auth', '/settings', '/partners/dashboard', '/partners/accept', '/partners/onboard']
// Pages that set their own title and description from data (shared links, public org profiles).
const DYNAMIC_PREFIXES = ['/o/', '/r/', '/s/', '/orgs/']

export const isPrivatePath = (pathname: string) => PRIVATE_PREFIXES.some(prefix => pathname === prefix || pathname.startsWith(`${prefix}/`))

function setTag(selector: string, create: () => HTMLElement, attribute: string, value: string) {
  let element = document.head.querySelector<HTMLElement>(selector)
  if (!element) { element = create(); document.head.appendChild(element) }
  element.setAttribute(attribute, value)
}
const meta = (key: 'name' | 'property', name: string, content: string) => setTag(`meta[${key}="${name}"]`, () => { const element = document.createElement('meta'); element.setAttribute(key, name); return element }, 'content', content)

/** Update the head for a route. Unknown paths render the landing page, so they point at "/". */
export function applySeo(pathname: string) {
  const path = pathname.replace(/\/+$/, '') || '/'
  const known = path in DESCRIPTIONS
  const dynamic = DYNAMIC_PREFIXES.some(prefix => path.startsWith(prefix))
  const canonical = `${SITE}${known || dynamic ? (path === '/' ? '/' : path) : '/'}`
  setTag('link[rel="canonical"]', () => { const element = document.createElement('link'); element.setAttribute('rel', 'canonical'); return element }, 'href', canonical)
  meta('name', 'robots', isPrivatePath(path) ? 'noindex, nofollow' : 'index, follow, max-image-preview:large')
  if (dynamic) return // the page fills its own description and Open Graph tags
  const description = DESCRIPTIONS[known ? path : '/']
  meta('name', 'description', description)
  meta('property', 'og:description', description)
  meta('property', 'og:url', canonical)
  meta('name', 'twitter:description', description)
}
