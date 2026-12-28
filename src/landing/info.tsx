// Trust and Contact pages.
import type { ReactNode } from 'react'
import { SiteFooter } from './SiteFooter'
import { SIGNUP_URL, SiteNav } from './SiteNav'

export type InfoPage = 'trust' | 'contact'
type Section = [string, ReactNode]

const content: Record<InfoPage, { kicker: string; title: ReactNode; intro: string; sections: Section[] }> = {
  trust: {
    kicker: 'TRUSTCORE',
    title: <>Trust is not a badge.<br /><em>It is the system.</em></>,
    intro: 'Twual helps people move through opportunity markets without advance-fee traps, stale links, or opaque recommendations.',
    sections: [
      ['Source checks', 'We prioritise official programme pages, identify who is behind a listing, check where an application goes, and watch deadlines. A Source Checked label means our team has reviewed the available source. It does not mean Twual guarantees selection.'],
      ['Verified organisations', 'Organisations can apply for verification by sending us evidence of who they are, such as registration documents and an official email domain. Once verified, what they post is published straight to the Line with a Verified Source badge. If a verified organisation breaks our rules, we suspend it and everything it has posted comes down at once.'],
      ['Nothing unreviewed', 'Listings we find ourselves, from feeds or spreadsheets, are never published automatically. A person on our team approves each one first.'],
      ['No-payment pledge', 'No listing on Twual should ask a Runner for money to apply. If an opportunity requests an application fee, a suspicious payment, or sensitive information too early, report it from the card and we will take it down while we investigate.'],
      ['Evidence before scale', 'Trust Report metrics, Runner stories and funded-seat counts are published only when they come from Twual’s actual operating data. We do not publish made-up numbers or testimonials.'],
    ],
  },
  contact: {
    kicker: 'COME FIND US',
    title: <>Questions, ideas,<br /><em>good opportunities?</em></>,
    intro: 'Twual is starting in Uyo and building for the next move across Nigeria and Africa. Tell us what you want to see on the Line.',
    sections: [
      ['For Runners', <>Create a free account to build your Line. For help with your account, billing or a listing that looks wrong, write to <a href="mailto:hello@twual.com">hello@twual.com</a>. You can also report a listing straight from its card.</>],
      ['For organisations', <>If your organisation runs a legitimate scholarship, fellowship, job, grant, competition or learning programme, <a href="/partners/onboard">create an organisation profile</a> and apply for verification. For partnerships, write to <a href="mailto:partners@twual.com">partners@twual.com</a>.</>],
      ['Your data', <>To exercise your data rights, use the export and delete controls in your account settings, or write to our data protection contact at <a href="mailto:dpo@twual.com">dpo@twual.com</a>. See the <a href="/privacy">Privacy Policy</a>.</>],
      ['Stories and press', <>Landed something through Twual? Write to <a href="mailto:stories@twual.com">stories@twual.com</a>. For everything else, <a href="mailto:hello@twual.com">hello@twual.com</a>.</>],
    ],
  },
}

export function InfoPageView({ page }: { page: InfoPage }) {
  const c = content[page]
  return <div className="info-page"><SiteNav /><main id="main"><section className="info-hero wrap"><p className="kicker">{c.kicker}</p><h1>{c.title}</h1><p className="info-intro">{c.intro}</p></section><section className="info-content wrap">{c.sections.map(([heading, copy], index) => <article className="info-block" key={heading}><span>0{index + 1}</span><div><h2>{heading}</h2><p>{copy}</p></div></article>)}</section><section className="info-cta wrap"><div><p className="kicker">THE NEXT MOVE</p><h2>Find your place<br /><em>on the Line.</em></h2></div><a className="button button-accent" href={SIGNUP_URL}>Get started free ↗</a></section></main><SiteFooter tagline="Built from Uyo, for everywhere." /></div>
}
