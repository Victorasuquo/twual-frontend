// Workstream E owns this file: pricing, stories, organisations marketing and legal pages.
export function PricingPage() { return <main className="page-shell"><h1>Pricing</h1></main> }
export function StoriesPage() { return <main className="page-shell"><h1>Stories</h1></main> }
export function OrganisationsPage() { return <main className="page-shell"><h1>For organisations</h1></main> }
export function LegalPage({ page }: { page: 'privacy' | 'terms' | 'refunds' }) { return <main className="page-shell"><h1>{page}</h1></main> }
