// Workstream E: pricing, stories, organisations marketing and legal pages.
import { useEffect, useState } from 'react'
import { LEGAL_EFFECTIVE, LEGAL_UPDATED, legalDocs } from './legal'
import type { LegalKind } from './legal'
import { SiteFooter } from './SiteFooter'
import { SIGNUP_URL, SiteNav } from './SiteNav'

function usePageTitle(title: string) { useEffect(() => { const previous = document.title; document.title = `${title} · Twual`; return () => { document.title = previous } }, [title]) }

function Check() { return <svg className="tick" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M2.5 7.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg> }

function Faq({ items }: { items: [string, string][] }) {
  const [open, setOpen] = useState<number | null>(0)
  return <div className="faq-list">{items.map(([q, a], i) => <div className="faq-item" key={q}><h3><button aria-expanded={open === i} aria-controls={`pfaq-${i}`} onClick={() => setOpen(open === i ? null : i)}><span>{q}</span><span aria-hidden="true">{open === i ? '−' : '+'}</span></button></h3><p id={`pfaq-${i}`} hidden={open !== i}>{a}</p></div>)}</div>
}

const freeFeatures = ['5 opportunities a day, across every category', 'Your personal Line, ranked for you', 'Locks and your Locker', 'Your Trail of applications', 'Reels from verified organisations']
const proFeatures = ['Unlimited opportunities every day', 'Early alerts when new matches land', 'Application and deadline reminders', 'Priority support', 'Everything in Free']
const pricingFaq: [string, string][] = [
  ['What counts as one of my 5 a day?', 'Each distinct opportunity you are shown on your Line counts once per day, in any category. Seeing the same one again does not count twice. Reels never count, and anyone can open a single opportunity someone shares with them. The count resets at midnight, Nigerian time.'],
  ['Are scholarships included in the free limit?', 'Yes. The 5-a-day limit covers every category, scholarships and funded education included. Pro removes the limit.'],
  ['How do I pay?', 'Pro is ₦999 a month, paid securely by card through Paystack and renewed monthly. Twual never sees your full card number.'],
  ['Can I cancel?', 'Any time, from the billing page. You keep Pro until the end of the month you have paid for and are not charged again.'],
  ['Do you give refunds?', 'Yes for duplicate or mistaken charges reported within 14 days. See the Refund Policy for the details.'],
  ['Will an opportunity ever ask me to pay?', 'No. Pro pays for speed and tools on Twual. No listing on Twual may ask you to pay to apply. If one does, report it.'],
]

export function PricingPage() {
  usePageTitle('Pricing')
  return <div className="marketing-page"><SiteNav /><main id="main">
    <section className="page-hero wrap"><p className="kicker">PRICING</p><h1>Free to find.<br /><em>Pro to move faster.</em></h1><p className="page-intro">Start with 5 opportunities a day across every category. Go Pro for the whole Line, every day, and a nudge before every deadline.</p></section>
    <section className="plans wrap" aria-label="Plans">
      <article className="plan"><header><h2>Twual Free</h2><p className="plan-price"><strong>₦0</strong><span>forever</span></p><p>Everything you need to find your next move.</p></header><ul>{freeFeatures.map(f => <li key={f}><Check />{f}</li>)}</ul><a className="button button-outline" href={SIGNUP_URL}>Get started free ↗</a></article>
      <article className="plan plan-pro"><header><h2>Twual Pro</h2><p className="plan-price"><strong>₦999</strong><span>per month</span></p><p>For Runners applying seriously this season.</p></header><ul>{proFeatures.map(f => <li key={f}><Check />{f}</li>)}</ul><a className="button button-accent" href="/app/billing">Go Pro ↗</a><small>Billed monthly through Paystack. Cancel any time; Pro stays on until the period ends.</small></article>
    </section>
    <section className="faq wrap"><div><p className="kicker">QUESTIONS</p><h2>Straight answers<br /><em>about money.</em></h2><a className="text-link" href="/refunds">Read the Refund Policy ↗</a></div><Faq items={pricingFaq} /></section>
  </main><SiteFooter /></div>
}

export function StoriesPage() {
  usePageTitle('Stories')
  return <div className="marketing-page"><SiteNav /><main id="main">
    <section className="page-hero wrap"><p className="kicker">LANDINGS</p><h1>Real wins,<br /><em>told by Runners.</em></h1><p className="page-intro">A Landing is the moment an application comes through: an offer, an admission, a grant, a seat. This page will hold real Landings from Twual Runners, and nothing else.</p></section>
    <section className="stories-empty wrap" aria-labelledby="stories-empty-title"><div className="stories-empty-card"><span className="landing-cross" aria-hidden="true">+</span><h2 id="stories-empty-title">The first Landings are on their way.</h2><p>We are not going to fill this page with made-up quotes. Stories appear here once Runners share them with us and we have checked them.</p><div className="stories-actions"><a className="button button-dark" href="mailto:stories@twual.com?subject=My%20Twual%20Landing">Share your story ↗</a><a className="text-link" href={SIGNUP_URL}>Start your own Line</a></div></div></section>
    <section className="how wrap"><div className="how-intro"><p className="kicker">HOW WE VERIFY</p><h2>Proof before<br /><em>we publish.</em></h2><p>Every story we show has passed the same checks. If any of them fail, it is not published.</p></div><ol className="steps">
      <li className="step"><span>01</span><h3>You tell us.</h3><p>Email stories@twual.com with what you landed, when, and how you found it on Twual.</p></li>
      <li className="step"><span>02</span><h3>We check it.</h3><p>We ask to see the offer, admission or award letter, and confirm the opportunity was on your Line or Trail. We only look; we do not keep a copy of the letter.</p></li>
      <li className="step"><span>03</span><h3>You approve it.</h3><p>You see the exact words, name and photo before anything goes live, and choose how much of your name to show.</p></li>
      <li className="step"><span>04</span><h3>You can take it down.</h3><p>Change your mind at any time and we remove it.</p></li>
    </ol></section>
  </main><SiteFooter /></div>
}

const orgReasons: [string, string][] = [
  ['Reach people who qualify', 'The Line ranks your opportunity for Runners whose profile, location and goals fit it, instead of showing it to everyone.'],
  ['Verified Source badge', 'Once we verify your organisation, everything you post carries a Verified Source badge, so Runners know it is really you.'],
  ['Publish instantly', 'Verified organisations publish straight to the Line, with no review queue. New organisations are reviewed by Trustcore first.'],
  ['A public profile', 'Your own page on Twual with your logo, banner, description and every open opportunity, ready to share.'],
  ['Reels', 'Add short YouTube or Instagram videos that explain the programme in your own voice, right inside the feed.'],
  ['Analytics', 'See views, Locks, Reel watch time and applications started, plus the names of Runners who engaged. Never their emails.'],
]
const orgSteps: [string, string][] = [
  ['Sign up', 'Create a Twual account with your work email.'],
  ['Create your organisation profile', 'Add your name, website, logo and banner, and invite your team.'],
  ['Submit verification evidence', 'Registration documents, an official email domain or a letter on letterhead: whatever proves who you are.'],
  ['Get verified', 'Trustcore checks your evidence. We will email you when you are verified or if we need more.'],
  ['Post', 'Publish opportunities and Reels. Verified posts go live straight away.'],
]

export function OrganisationsPage() {
  usePageTitle('For Organisations')
  return <div className="partner-page"><SiteNav /><main id="main">
    <section className="partner-hero wrap"><div><p className="kicker">FOR ORGANISATIONS</p><h1>Open the right door.<br /><em>Reach the right person.</em></h1><p>Twual puts legitimate scholarships, fellowships, jobs, grants, competitions and learning programmes in front of people who can genuinely pursue them.</p><div className="partner-actions"><a className="button button-dark" href="/partners/onboard">Create your organisation ↗</a><a className="text-link" href="#steps">See how it works ↓</a></div></div><div className="partner-art" aria-hidden="true"><div className="partner-art-note">SOURCE<br /><strong>VERIFIED BY TRUSTCORE</strong></div><div className="partner-art-card"><span>THE LINE</span><strong>One clear<br />opportunity<br /><em>at a time.</em></strong><small>For people ready to move.</small></div></div></section>
    <section className="org-reasons wrap" aria-labelledby="org-why"><div className="org-reasons-head"><p className="kicker">WHY POST ON TWUAL</p><h2 id="org-why">Visibility is useful.<br /><em>Relevance is better.</em></h2></div><dl className="org-reason-list">{orgReasons.map(([title, copy]) => <div key={title}><dt>{title}</dt><dd>{copy}</dd></div>)}</dl></section>
    <section className="partner-trust"><div className="wrap"><p className="kicker">THE ONE RULE</p><h2>Never ask a Runner<br /><em>to pay to apply.</em></h2><div className="trustcore-grid">{[['Truthful listings', 'Eligibility, benefits and deadlines exactly as they are, linked to your official application route.'], ['No fees, ever', 'No application, processing or shortlisting fees. A verified organisation that charges one is suspended and all its content comes down.'], ['Respect for Runners', 'Analytics show names so you can understand your reach. They are not a contact list.']].map(([item, copy]) => <div className="trustcore-item" key={item}><h3>{item}</h3><p>{copy}</p></div>)}</div></div></section>
    <section id="steps" className="partner-process wrap"><div><p className="kicker">FROM SIGN-UP TO THE LINE</p><h2>Five steps<br /><em>to verified.</em></h2><a className="button button-accent" href="/partners/onboard">Start now ↗</a></div><ol className="partner-steps">{orgSteps.map(([title, copy], i) => <li key={title}><span>{String(i + 1).padStart(2, '0')}</span><div><h3>{title}</h3><p>{copy}</p></div></li>)}</ol></section>
    <section className="partner-final"><div className="wrap partner-final-inner"><div><p className="kicker">PARTNERSHIPS</p><h2>Running a large programme<br /><em>or a network?</em></h2></div><div><p>Universities, foundations, governments and employers with many calls a year can talk to us about bulk posting and partnerships.</p><a className="button button-accent" href="mailto:partners@twual.com">partners@twual.com ↗</a></div></div></section>
  </main><SiteFooter tagline="For organisations who open doors." /></div>
}

export function LegalPage({ page }: { page: 'privacy' | 'terms' | 'refunds' }) {
  const doc = legalDocs[page as LegalKind]
  usePageTitle(doc.title)
  return <div className="marketing-page legal-page"><SiteNav /><main id="main">
    <section className="page-hero legal-hero wrap"><p className="legal-draft" role="note"><span className="dot" aria-hidden="true" />Draft for legal review. This document has not yet been reviewed by a lawyer.</p><p className="kicker">{doc.kicker}</p><h1>{doc.title}</h1><p className="page-intro">{doc.summary}</p><p className="legal-dates"><span>Effective: {LEGAL_EFFECTIVE}</span><span>Last updated: {LEGAL_UPDATED}</span></p></section>
    <div className="legal-layout wrap">
      <nav className="legal-toc" aria-label="On this page"><p>On this page</p><ol>{doc.sections.map(s => <li key={s.id}><a href={`#${s.id}`}>{s.heading}</a></li>)}</ol><p className="legal-other">{(['privacy', 'terms', 'refunds'] as const).filter(k => k !== page).map(k => <a key={k} href={`/${k}`}>{legalDocs[k].title}</a>)}</p></nav>
      <article className="legal-body">{doc.sections.map((s, i) => <section key={s.id} id={s.id} aria-labelledby={`${s.id}-h`}><h2 id={`${s.id}-h`}><span>{String(i + 1).padStart(2, '0')}</span>{s.heading}</h2>{s.body}</section>)}</article>
    </div>
  </main><SiteFooter /></div>
}
