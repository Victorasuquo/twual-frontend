// Marketing landing page.
import { useEffect, useRef, useState } from 'react'
import { RotatingText } from './RotatingText'
import { SiteFooter } from './SiteFooter'
import { SIGNUP_URL, SiteNav } from './SiteNav'

type Opportunity = {
  title: string; source: string; category: string; location: string; value: string
  deadline: string; effort: string; fit: number; url: string; badge: 'Official' | 'Source checked'; imagePosition: string
}

// Hardcoded "Meet The Line" samples. The owner asked to keep these exactly as they are.
const opportunities: Opportunity[] = [
  { title: 'Chevening Scholarships Nigeria', source: 'UK Government', category: 'Study', location: 'United Kingdom', value: 'Fully funded master’s', deadline: '2026-10-06T11:00:00Z', effort: 'Deep dive', fit: 96, url: 'https://www.chevening.org/scholarship/nigeria/', badge: 'Official', imagePosition: '0% 50%' },
  { title: 'BuildX NACOS 2026', source: 'NACOS National', category: 'Competition', location: 'Virtual · Nigeria', value: '₦1,000,000 prize pool', deadline: '2026-09-20T23:59:00+01:00', effort: 'Quick start', fit: 91, url: 'https://hack.nacos.org.ng/BuildXNACOS', badge: 'Official', imagePosition: '66% 50%' },
  { title: 'Dolcezza Africa Accelerator', source: 'Dolcezza Africa', category: 'Learning', location: 'Remote · Africa', value: '97% scholarship + internship', deadline: '2026-09-20T23:59:00+01:00', effort: 'Steady build', fit: 88, url: 'https://acceleration.dolcezza.africa/', badge: 'Official', imagePosition: '100% 50%' },
  { title: 'IFRA-Nigeria Research Grants 2027', source: 'IFRA-Nigeria', category: 'Fellowship', location: 'West Africa', value: 'Research funding', deadline: '2026-10-30T23:59:00+01:00', effort: 'Deep dive', fit: 87, url: 'https://www.ifra-nigeria.org/opportunities/calls-grants', badge: 'Official', imagePosition: '0% 100%' },
  { title: 'Mastercard Foundation Scholars Programme', source: 'Mastercard Foundation', category: 'Study', location: 'Africa-wide', value: 'Funded education', deadline: '2026-09-15T23:59:00+01:00', effort: 'Deep dive', fit: 85, url: 'https://opportunity.africanofilter.org/', badge: 'Source checked', imagePosition: '33% 100%' },
  { title: 'African Leadership University Scholarship', source: 'African Leadership University', category: 'Study', location: 'Kigali / Mauritius', value: 'Scholarship support', deadline: '2026-09-20T23:59:00+01:00', effort: 'Steady build', fit: 82, url: 'https://opportunity.africanofilter.org/', badge: 'Source checked', imagePosition: '66% 100%' },
  { title: 'Westerwelle Young Founders Programme', source: 'Westerwelle Foundation', category: 'Capital', location: 'Germany + remote', value: 'Founder support', deadline: '2026-09-30T23:59:00+01:00', effort: 'Deep dive', fit: 79, url: 'https://opportunity.africanofilter.org/', badge: 'Source checked', imagePosition: '100% 100%' },
]

const categories = ['Study', 'Fellowships', 'Work', 'Capital', 'Competitions', 'Learning', 'Platform']
const faqs = [
  ['Is Twual free?', 'Yes. Twual Free shows you up to 5 opportunities a day across every category, plus The Line, Locks, your Trail and Reels. Twual Pro is ₦999 a month for unlimited opportunities each day, early alerts and application reminders.'],
  ['How do you verify opportunities?', 'We prioritise official programme pages, check application links, watch deadlines, and remove any Source that asks people to pay to apply. Nothing is published from a feed or spreadsheet without a person on our team reviewing it, unless it comes from an organisation we have already verified.'],
  ['How does Twual make money?', 'From Twual Pro subscriptions. Pro buys speed and tools. No opportunity on Twual will ever ask you to pay to apply.'],
  ['Is my CV safe?', 'Your CV is stored privately and used only to improve your Line. Organisations never get bulk access to Runner CVs. You can download or delete your data from your account at any time.'],
  ['Do you work outside Nigeria?', 'Nigeria is our first market, starting with Uyo and the South-South. The Line already lists opportunities open to Nigerians around the world, and it will expand across Africa as local supply grows.'],
]

const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' })
function deadlineLabel(date: string) {
  const ms = new Date(date).getTime() - Date.now(); const days = Math.ceil(ms / 86400000)
  if (ms <= 0) return `Closed ${dateFormat.format(new Date(date))}`
  return days > 1 ? `${days}d left` : 'Closing today'
}

export function Landing() {
  const [faq, setFaq] = useState<number | null>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const parallaxImage = useRef<HTMLDivElement>(null)

  // Links such as /#line arrive from other pages through the client router, which scrolls to the top.
  useEffect(() => { const id = window.location.hash.slice(1); if (id) requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView()) }, [])

  useEffect(() => {
    const el = scroller.current
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let id = 0
    let paused = false
    const tick = () => { if (!paused) { el.scrollLeft += 0.35; if (el.scrollLeft >= el.scrollWidth - el.clientWidth - 2) el.scrollLeft = 0 }; id = requestAnimationFrame(tick) }
    const pause = () => { paused = true }; const resume = () => { paused = false }
    el.addEventListener('mouseenter', pause); el.addEventListener('mouseleave', resume); el.addEventListener('focusin', pause); el.addEventListener('focusout', resume); el.addEventListener('touchstart', pause, { passive: true }); el.addEventListener('touchend', resume)
    id = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(id); el.removeEventListener('mouseenter', pause); el.removeEventListener('mouseleave', resume); el.removeEventListener('focusin', pause); el.removeEventListener('focusout', resume); el.removeEventListener('touchstart', pause); el.removeEventListener('touchend', resume) }
  }, [])

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let raf = 0
    const update = () => {
      if (raf) return
      raf = requestAnimationFrame(() => {
        raf = 0
        const image = parallaxImage.current
        const section = image?.parentElement
        if (!image || !section) return
        const distance = window.innerHeight / 2 - section.getBoundingClientRect().top
        image.style.transform = `translate3d(0, ${Math.max(-42, Math.min(42, distance / 18))}px, 0)`
      })
    }
    window.addEventListener('scroll', update, { passive: true })
    update()
    return () => { window.removeEventListener('scroll', update); cancelAnimationFrame(raf) }
  }, [])

  return <>
    <SiteNav />
    <main id="main">
    <section id="top" className="hero wrap">
      <div className="hero-copy"><p className="kicker">THE PERSONALISED OPPORTUNITY FEED FOR AFRICA</p><h1>You already qualify for something. <em>You just have not seen it yet.</em></h1><p className="hero-sub">Twual reads your story and builds a feed of scholarships, jobs, fellowships, grants and internships you can actually win.</p><div className="hero-actions"><a className="button button-accent" href={SIGNUP_URL}>See what you qualify for <span>↗</span></a><a className="text-link" href="/app?mode=signin">I have an account</a></div></div>
      <div className="hero-art"><img src="/twual-hero.webp" width={1600} height={900} fetchPriority="high" decoding="async" alt="A student on a tropical Nigerian campus, surrounded by notes and opportunity markers." /><div className="art-label">STARTING IN UYO<br /><strong>BUILT FOR THE NEXT MOVE</strong></div><div className="art-stamp">01<br /><span>YOUR LINE</span></div></div>
    </section>

    <section className="pulse" aria-labelledby="pulse-title">
      <div className="pulse-fluid" aria-hidden="true"><span className="pulse-blob pulse-blob-1" /><span className="pulse-blob pulse-blob-2" /><span className="pulse-blob pulse-blob-3" /></div>
      <div className="wrap pulse-inner">
        <p className="kicker pulse-kicker" id="pulse-title"><span className="pulse-live" aria-hidden="true" />LIVE ON TWUAL RIGHT NOW</p>
        <RotatingText className="rotator-band" />
        <div className="pulse-foot"><p className="pulse-pledge"><span className="dot" aria-hidden="true" />Verified opportunities only. <strong>No listing on Twual will ever ask you for money.</strong></p><a className="button button-accent button-small" href={SIGNUP_URL}>Find what is open for you <span>↗</span></a></div>
      </div>
    </section>

    <section id="line" className="line-section" aria-labelledby="line-title"><div className="wrap section-head"><div><p className="kicker">MEET THE LINE</p><h2 id="line-title">Big possibilities.<br /><em>One scroll away.</em></h2></div><p className="section-note">Sample cards from real programmes, some from earlier rounds. Your own Line shows what is open now and ranks it for you.</p></div><div className="opportunity-scroller" ref={scroller}>{opportunities.map((op, index) => <article className="op-card" key={op.title}><div className="op-top"><span className="op-category">{op.category}</span><span className="fit">{op.fit} FIT</span></div><div className="op-graphic" style={{ backgroundImage: `url(/twual-line.webp)`, backgroundPosition: op.imagePosition }}><span>{String(index + 1).padStart(2, '0')}</span><b aria-hidden="true">{op.category === 'Study' ? 'S' : op.category === 'Capital' ? 'C' : op.category === 'Competition' ? 'X' : 'F'}</b></div><div className="op-body"><p className="source">{op.source} <span className="verified" aria-label={op.badge}>✓</span></p><h3>{op.title}</h3><p className="op-value">{op.value}</p><div className="op-meta"><span>{op.location}</span><span className="deadline">{deadlineLabel(op.deadline)}</span></div><p className="effort">{op.effort} application</p><div className="op-actions"><a className="apply-link" href={op.url} target="_blank" rel="noopener noreferrer" aria-label={`Apply to ${op.title} on the official site (opens in a new tab)`}>Apply <span>↗</span></a><a className="op-save" href={SIGNUP_URL}>Lock it on my Line</a></div></div></article>)}</div><div className="wrap line-foot"><span>Scroll to explore <span className="scroll-arrow">→</span></span><span>{opportunities.length} sample opportunities</span></div></section>

    <section id="how" className="how wrap"><div className="how-intro"><p className="kicker">NO MORE NOISE</p><h2>The right opportunity<br /><em>changes the whole route.</em></h2><p>Twual takes the hunt out of opportunity hunting. You bring the ambition. We bring the relevance.</p><a className="button button-dark" href={SIGNUP_URL}>Build my Line ↗</a></div><ol className="steps"><li className="step"><span>01</span><h3>Tell us about you.</h3><p>Your interests, skills, location and where you want to go next. Add your CV if you like.</p></li><li className="step"><span>02</span><h3>Get your Line.</h3><p>A living feed of things you are genuinely qualified to pursue, plus short Reels from the organisations behind them.</p></li><li className="step"><span>03</span><h3>Lock it. Land it.</h3><p>Keep deadlines close in your Locker and record every Move on your Trail.</p></li></ol></section>

    <section className="landings" aria-labelledby="landings-title"><div className="wrap landing-inner"><div><p className="kicker">LANDINGS</p><h2 id="landings-title">Real wins belong<br /><em>right here.</em></h2><p className="muted">We will only publish a Landing when a Runner shares it, agrees to it being shown, and we have checked it against the offer or acceptance letter. No made-up testimonials.</p></div><div className="landing-empty"><span className="landing-cross" aria-hidden="true">+</span><p>THE FIRST LANDINGS ARE BEING WRITTEN</p><span>Landed something you found on Twual? Tell us and it could be the first story here.</span><div className="landing-empty-actions"><a className="button button-dark" href="mailto:stories@twual.com?subject=My%20Twual%20Landing">Share your story ↗</a><a className="text-link" href="/stories">How we verify stories</a></div></div></div></section>

    <section className="categories wrap"><div className="category-title"><p className="kicker">THE OPPORTUNITY ECONOMY</p><h2>Not a job board.<br /><em>A wider horizon.</em></h2><a className="button button-outline" href="#line">Explore the Line ↗</a></div><ul className="category-list">{categories.map((category, i) => <li className="category-row" key={category}><span>0{i + 1}</span><strong>{category}</strong><span className="category-arrow" aria-hidden="true">↗</span></li>)}</ul></section>

    <section id="trust" className="trust wrap"><div className="trust-pledge"><p className="kicker">THE HARD PROMISE</p><h2>No payment<br /><em>to apply. Ever.</em></h2><p>In a market full of advance-fee scams, trust is not a footer link. It is the product.</p><a className="text-link" href="/trust">Read the pledge ↗</a><br /><a className="button button-outline trust-cta" href={SIGNUP_URL}>Join a trusted Line ↗</a></div><div className="trust-details"><div className="trust-card"><span className="trust-number">01</span><h3>Verified Source</h3><p>We know who is behind the listing and where the application goes.</p></div><div className="trust-card"><span className="trust-number">02</span><h3>Deadline watched</h3><p>Closing dates and broken links are checked so your time is not wasted.</p></div><div className="trust-card"><span className="trust-number">03</span><h3>Runner protected</h3><p>Report a payment request in one tap. Confirmed offenders are removed.</p></div></div></section>

    <section className="pricing wrap" aria-labelledby="pricing-title"><div><p className="kicker">SIMPLE BY DESIGN</p><h2 id="pricing-title">Free to find.<br /><em>Worth paying for.</em></h2><p className="muted">Start free. Go Pro when you want every opportunity, every day, and a nudge before each deadline.</p><a className="text-link pricing-more" href="/pricing">Compare plans ↗</a></div><div className="price-grid"><div className="price-card"><span>TWUAL FREE</span><strong>₦0</strong><p>5 opportunities a day across every category, plus The Line, Locks, your Trail and Reels.</p><a className="button button-outline" href={SIGNUP_URL}>Get started free ↗</a></div><div className="price-card featured"><span>TWUAL PRO</span><strong>₦999<small>/month</small></strong><p>Unlimited opportunities every day, early alerts, application reminders and priority support. Cancel any time.</p><a className="button button-accent" href="/app/billing">Go Pro ↗</a></div></div></section>

    <section className="open-section"><div className="wrap open-inner"><div><p className="kicker">TWUAL OPEN</p><h2>Opportunity should<br /><em>stay open.</em></h2></div><div className="open-copy"><p>10% of subscription revenue will fund Pro seats for students, NYSC members and Runners who cannot pay.</p><div className="open-counter"><strong>Opening seats soon</strong><span>We will publish the number when the first seats are funded.</span></div><a className="button button-accent" href="mailto:hello@twual.com?subject=Twual%20Open">Support Twual Open ↗</a></div></div></section>

    <section className="source-cta wrap"><div><p className="kicker">FOR ORGANISATIONS</p><h2>Have an opportunity<br /><em>worth finding?</em></h2></div><div><p>Reach qualified people, not a crowd. Verified organisations publish straight to the Line with a Verified Source badge, Reels and analytics.</p><a className="button button-dark" href="/organisations">Post as an organisation <span>↗</span></a></div></section>

    <section className="footer-parallax"><div className="footer-parallax-image" ref={parallaxImage} /><div className="wrap footer-parallax-copy"><p className="kicker">THE NEXT MOVE</p><h2>Find the thing<br /><em>that finds you.</em></h2><a className="button button-accent" href={SIGNUP_URL}>See what you qualify for ↗</a></div></section>

    <section id="faq" className="faq wrap"><div><p className="kicker">FAQ</p><h2>Good questions<br /><em>deserve straight answers.</em></h2><a className="text-link" href="mailto:hello@twual.com">Ask Twual a question ↗</a></div><div className="faq-list">{faqs.map(([q, a], i) => <div className="faq-item" key={q}><h3><button aria-expanded={faq === i} aria-controls={`faq-${i}`} onClick={() => setFaq(faq === i ? null : i)}><span>{q}</span><span aria-hidden="true">{faq === i ? '−' : '+'}</span></button></h3><p id={`faq-${i}`} hidden={faq !== i}>{a}</p></div>)}</div></section>
    </main>
    <SiteFooter />
  </>
}
