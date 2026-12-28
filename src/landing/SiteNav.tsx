// Shared marketing navigation: full link row on desktop, an accessible sheet behind a menu button on small screens.
import { useEffect, useRef, useState } from 'react'
import { usePathname } from '../lib/router'
import { Wordmark } from './Mark'
import { InstallAppButton } from './PwaPrompts'

export const SIGNUP_URL = '/app?mode=signup'
export const SIGNIN_URL = '/app?mode=signin'

const links: [string, string][] = [
  ['The Line', '/#line'], ['How it works', '/#how'], ['Trust', '/trust'], ['Reels', '/reels'],
  ['For Organisations', '/organisations'], ['Pricing', '/pricing'], ['Stories', '/stories'],
]

function isCurrent(href: string, pathname: string) { return !href.includes('#') && (href === pathname || (href === '/organisations' && pathname === '/partners')) }

export function SiteNav() {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const sheet = useRef<HTMLDivElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)

  useEffect(() => { setOpen(false) }, [pathname])
  // One index.html serves every page, so keep the canonical and og:url in step with the route.
  useEffect(() => { const url = `https://twual.com${pathname === '/' ? '/' : pathname}`; document.querySelector('link[rel="canonical"]')?.setAttribute('href', url); document.querySelector('meta[property="og:url"]')?.setAttribute('content', url) }, [pathname])
  useEffect(() => {
    if (!open) return
    const el = sheet.current; if (!el) return
    document.body.classList.add('modal-open')
    const focusables = () => Array.from(el.querySelectorAll<HTMLElement>('a[href],button:not([disabled])'))
    el.querySelector<HTMLElement>('.nav-sheet-close')?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); setOpen(false); toggle.current?.focus(); return }
      if (event.key !== 'Tab') return
      const items = focusables(); if (!items.length) return
      const first = items[0]; const last = items[items.length - 1]
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
    }
    const mq = window.matchMedia('(min-width: 1081px)'); const onWide = () => { if (mq.matches) setOpen(false) }
    document.addEventListener('keydown', onKey); mq.addEventListener('change', onWide)
    return () => { document.removeEventListener('keydown', onKey); mq.removeEventListener('change', onWide); document.body.classList.remove('modal-open') }
  }, [open])

  const close = () => setOpen(false)
  return <header className="site-header">
    <a className="skip-link" href="#main">Skip to content</a>
    <nav className="nav wrap site-nav" aria-label="Main">
      <Wordmark />
      <div className="nav-links">{links.map(([label, href]) => <a key={href} href={href} aria-current={isCurrent(href, pathname) ? 'page' : undefined}>{label}</a>)}</div>
      <div className="nav-actions"><a className="nav-signin" href={SIGNIN_URL}>Sign in</a><a className="button button-dark button-small" href={SIGNUP_URL}>Get started</a></div>
      <button ref={toggle} type="button" className="nav-menu-button" aria-expanded={open} aria-controls="site-menu" aria-label={open ? 'Close menu' : 'Open menu'} onClick={() => setOpen(!open)}><span aria-hidden="true" /><span aria-hidden="true" /></button>
    </nav>
    {open && <div className="nav-sheet-backdrop" onMouseDown={close}><div ref={sheet} id="site-menu" className="nav-sheet" role="dialog" aria-modal="true" aria-label="Menu" onMouseDown={event => event.stopPropagation()}>
      <div className="nav-sheet-top"><Wordmark /><button type="button" className="nav-sheet-close" aria-label="Close menu" onClick={() => { close(); toggle.current?.focus() }}><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M3 3l12 12M15 3L3 15" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg></button></div>
      <ul className="nav-sheet-links">{links.map(([label, href]) => <li key={href}><a href={href} onClick={close} aria-current={isCurrent(href, pathname) ? 'page' : undefined}>{label}</a></li>)}</ul>
      <div className="nav-sheet-actions"><a className="button button-dark" href={SIGNUP_URL} onClick={close}>Get started free</a><a className="button button-outline" href={SIGNIN_URL} onClick={close}>Sign in</a><InstallAppButton className="button button-outline" /></div>
      <p className="nav-sheet-note">No listing on Twual will ever ask you for money to apply.</p>
    </div></div>}
  </header>
}
