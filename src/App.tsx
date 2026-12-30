import { lazy, Suspense, useEffect } from 'react'
import type { JSX } from 'react'
import { matchPath, usePathname } from './lib/router'
import { Landing } from './landing/Landing'
import { AnalyticsConsent } from './landing/AnalyticsConsent'
import { startAnalytics, trackPage } from './lib/analytics'
import { applySeo } from './lib/seo'

startAnalytics()

// Marketing pages load with the landing bundle; the app surfaces are split so a Runner on a
// phone downloads only the screen they opened.
const named = <T,>(loader: () => Promise<T>, key: keyof T) => lazy(async () => ({ default: (await loader())[key] as unknown as () => JSX.Element }))
const RunnerExperience = lazy(() => import('./runner'))
const SourceWorkspace = lazy(() => import('./source'))
const AdminWorkspace = lazy(() => import('./admin'))
const AuthCallback = named(() => import('./auth'), 'AuthCallback')
const VerifyEmailPage = named(() => import('./auth'), 'VerifyEmailPage')
const ResetPasswordPage = named(() => import('./auth'), 'ResetPasswordPage')
const NotificationSettingsPage = named(() => import('./notifications'), 'NotificationSettingsPage')
const ReelsPage = named(() => import('./reels'), 'ReelsPage')
const SharedOpportunityPage = lazy(async () => ({ default: (await import('./share')).SharedOpportunityPage }))
const SharedReelPage = lazy(async () => ({ default: (await import('./share')).SharedReelPage }))
const ShareLinkResolver = lazy(async () => ({ default: (await import('./share')).ShareLinkResolver }))
const OrgProfilePage = lazy(async () => ({ default: (await import('./orgs')).OrgProfilePage }))
const LegalPage = lazy(async () => ({ default: (await import('./landing/pages')).LegalPage }))
const PricingPage = named(() => import('./landing/pages'), 'PricingPage')
const StoriesPage = named(() => import('./landing/pages'), 'StoriesPage')
const OrganisationsPage = named(() => import('./landing/pages'), 'OrganisationsPage')
const InfoPageView = lazy(async () => ({ default: (await import('./landing/info')).InfoPageView }))

function PageLoading() { return <main className="page-loading" aria-busy="true"><span className="mark" aria-hidden="true">t</span><span className="sr-only">Loading…</span></main> }

const pages: [string, (params: Record<string, string>) => JSX.Element][] = [
  ['/', () => <Landing />],
  ['/privacy', () => <LegalPage page="privacy" />],
  ['/terms', () => <LegalPage page="terms" />],
  ['/refunds', () => <LegalPage page="refunds" />],
  ['/trust', () => <InfoPageView page="trust" />],
  ['/contact', () => <InfoPageView page="contact" />],
  ['/pricing', () => <PricingPage />],
  ['/stories', () => <StoriesPage />],
  ['/organisations', () => <OrganisationsPage />],
  ['/partners', () => <OrganisationsPage />],
  ['/partners/onboard', () => <SourceWorkspace mode="onboard" />],
  ['/partners/accept', () => <SourceWorkspace mode="accept" />],
  ['/partners/dashboard', () => <SourceWorkspace />],
  ['/admin/operations', () => <AdminWorkspace />],
  ['/auth/callback', () => <AuthCallback />],
  ['/auth/verify', () => <VerifyEmailPage />],
  ['/auth/reset', () => <ResetPasswordPage />],
  ['/settings/notifications', () => <NotificationSettingsPage />],
  ['/reels', () => <ReelsPage />],
  ['/o/:code', ({ code }) => <SharedOpportunityPage code={code} />],
  ['/r/:code', ({ code }) => <SharedReelPage code={code} />],
  ['/s/:code', ({ code }) => <ShareLinkResolver code={code} />],
  ['/orgs/:slug', ({ slug }) => <OrgProfilePage slug={slug} />],
]

function route(pathname: string): JSX.Element {
  if (pathname === '/app' || pathname.startsWith('/app/')) return <RunnerExperience />
  for (const [pattern, render] of pages) { const params = matchPath(pattern, pathname); if (params) return render(params) }
  return <Landing />
}

function App() {
  const pathname = usePathname()
  // The page's own effects (titles, shared-link meta) run first; this fills in the rest.
  useEffect(() => { applySeo(pathname); const timer = window.setTimeout(() => trackPage(pathname), 300); return () => window.clearTimeout(timer) }, [pathname])
  return <><Suspense fallback={<PageLoading />}>{route(pathname)}</Suspense><AnalyticsConsent /></>
}

export default App
