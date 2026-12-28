import type { JSX } from 'react'
import { matchPath, usePathname } from './lib/router'
import { AuthCallback, ResetPasswordPage, VerifyEmailPage } from './auth'
import { NotificationSettingsPage } from './notifications'
import { ReelsPage } from './reels'
import { SharedOpportunityPage, SharedReelPage, ShareLinkResolver } from './share'
import { OrgProfilePage } from './orgs'
import { LegalPage, OrganisationsPage, PricingPage, StoriesPage } from './landing/pages'
import { Landing } from './landing/Landing'
import { InfoPageView } from './landing/info'
import RunnerExperience from './runner'
import SourceWorkspace from './source'
import AdminWorkspace from './admin'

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

function App() {
  const pathname = usePathname()
  if (pathname === '/app' || pathname.startsWith('/app/')) return <RunnerExperience />
  for (const [pattern, render] of pages) { const params = matchPath(pattern, pathname); if (params) return render(params) }
  return <Landing />
}

export default App
