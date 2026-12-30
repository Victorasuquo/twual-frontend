// Shared marketing/legal footer.
import { ANALYTICS_ID, clearConsent } from '../lib/analytics'
import { usePathname } from '../lib/router'
import { Wordmark } from './Mark'
import { InstallAppButton } from './PwaPrompts'
import { SIGNUP_URL } from './SiteNav'

const product: [string, string][] = [['The Line', '/#line'], ['Reels', '/reels'], ['Pricing', '/pricing'], ['Stories', '/stories'], ['For Organisations', '/organisations']]
const company: [string, string][] = [['Trust', '/trust'], ['Contact', '/contact'], ['Privacy', '/privacy'], ['Terms', '/terms'], ['Refunds', '/refunds']]

export function SiteFooter({ tagline = 'Stop scrolling. Start landing.' }: { tagline?: string }) {
  const pathname = usePathname()
  const link = ([label, href]: [string, string]) => <li key={href}><a href={href} aria-current={href === pathname ? 'page' : undefined}>{label}</a></li>
  return <footer className="footer site-footer">
    <div className="wrap footer-top"><div className="footer-brand"><Wordmark inverse /><p>{tagline}</p></div><div className="footer-cta"><a className="button button-accent" href={SIGNUP_URL}>Get started free ↗</a><InstallAppButton className="button button-ghost" /></div></div>
    <div className="wrap footer-columns"><nav aria-label="Product"><h2>Product</h2><ul>{product.map(link)}</ul></nav><nav aria-label="Company and legal"><h2>Company</h2><ul>{company.map(link)}</ul></nav><div><h2>Write to us</h2><ul><li><a href="mailto:hello@twual.com">hello@twual.com</a></li>{ANALYTICS_ID && <li><button type="button" className="footer-link-button" onClick={clearConsent}>Cookie choices</button></li>}</ul></div></div>
    <div className="wrap footer-bottom"><span>© {new Date().getFullYear()} Twual. Built from Uyo, for everywhere.</span><span>No payment to apply. Ever.</span></div>
  </footer>
}
