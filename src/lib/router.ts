// Tiny pathname router. Vercel rewrites every path to index.html (see vercel.json).
import { useEffect, useState } from 'react'

export type Match = { route: string; params: Record<string, string> }

export function matchPath(pattern: string, pathname: string): Record<string, string> | null {
  const a = pattern.replace(/\/+$/, '').split('/'); const b = pathname.replace(/\/+$/, '').split('/')
  if (a.length !== b.length) return null
  const params: Record<string, string> = {}
  for (let i = 0; i < a.length; i++) {
    if (a[i].startsWith(':')) params[a[i].slice(1)] = decodeURIComponent(b[i])
    else if (a[i] !== b[i]) return null
  }
  return params
}

export function navigate(to: string, replace = false) {
  if (replace) window.history.replaceState(null, '', to); else window.history.pushState(null, '', to)
  window.dispatchEvent(new PopStateEvent('popstate'))
  window.scrollTo(0, 0)
}

export function usePathname(): string {
  const [pathname, setPathname] = useState(window.location.pathname)
  useEffect(() => { const update = () => setPathname(window.location.pathname); window.addEventListener('popstate', update); return () => window.removeEventListener('popstate', update) }, [])
  return pathname
}

/** Intercept clicks on same-origin <a href="/..."> so internal links don't reload the page. */
export function installLinkInterceptor() {
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    const anchor = (event.target as HTMLElement | null)?.closest?.('a')
    if (!anchor || anchor.target || anchor.hasAttribute('download') || anchor.dataset.reload !== undefined) return
    const url = new URL(anchor.href, window.location.href)
    if (url.origin !== window.location.origin || url.pathname.startsWith('/api/')) return
    if (url.pathname === window.location.pathname && url.hash) return
    event.preventDefault(); navigate(url.pathname + url.search + url.hash)
  })
}
