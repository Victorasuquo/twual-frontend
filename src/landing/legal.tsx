// Privacy Policy, Terms of Service and Refund Policy.
// Written against the Nigeria Data Protection Act 2023 (NDPA) and the NDPC General
// Application and Implementation Directive 2025 (GAID). Reviewed by counsel; the controller is Twual Inc.
// Retention periods mirror twual-backend app/config.py (retention_* settings) and app/retention.py.
import type { ReactNode } from 'react'

export type LegalKind = 'privacy' | 'terms' | 'refunds'
export type LegalSection = { id: string; heading: string; body: ReactNode }
export type LegalDoc = { title: string; kicker: string; summary: string; sections: LegalSection[] }

export const LEGAL_EFFECTIVE = '29 December 2026'
export const LEGAL_UPDATED = '29 December 2026'
const ENTITY = 'Twual Inc'
const DPO = <a href="mailto:hello@twual.com">hello@twual.com</a>
const HELLO = <a href="mailto:hello@twual.com">hello@twual.com</a>

const privacy: LegalDoc = {
  title: 'Privacy Policy',
  kicker: 'PRIVACY',
  summary: 'What Twual collects, why, who we share it with, how long we keep it, and how you control it.',
  sections: [
    { id: 'who', heading: 'Who we are', body: <>
      <p>Twual ("Twual", "we", "us") runs the Twual website, web app and installable app at twual.com. For the personal data described in this policy, the data controller is <strong>{ENTITY}</strong>.</p>
      <p>Our data protection contact is reachable at {DPO}. We will register with, and file compliance audit returns to, the Nigeria Data Protection Commission (NDPC) where the Nigeria Data Protection Act 2023 ("NDPA") and the GAID 2025 require it.</p>
      <p>In this policy, a <strong>Runner</strong> is a person using Twual to find opportunities, and an <strong>organisation</strong> (or Source) is a body that posts opportunities or Reels on Twual.</p>
    </> },
    { id: 'collect', heading: 'The data we collect', body: <>
      <h3>Data you give us</h3>
      <ul>
        <li><strong>Account:</strong> your name, email address and password (stored only as a one-way hash). If you sign in with Google, we receive your name, email address, Google account identifier and whether Google has verified your email. We never receive your Google password.</li>
        <li><strong>Profile:</strong> your interests, skills, education, career stage, location, the countries and categories you care about, and any other goals you choose to tell us.</li>
        <li><strong>CV and documents:</strong> any CV you upload, and the facts we extract from it (for example qualifications, skills and experience) to rank your Line.</li>
        <li><strong>Organisation data:</strong> if you act for an organisation, its name, logo, banner, website, description and the verification evidence you submit (for example registration documents), plus the names and emails of team members you invite.</li>
        <li><strong>Messages:</strong> what you send us by email or through reports, including reports about listings.</li>
      </ul>
      <h3>Data created when you use Twual</h3>
      <ul>
        <li><strong>Activity on the Line:</strong> which opportunities you are shown, open, Lock, share, report or apply to, and the Moves you record on your Trail. We also count how many opportunities you have viewed each day to apply the free daily limit.</li>
        <li><strong>Reels watch tracking:</strong> when you watch a Reel we record, per video, that you started it, how long you watched, whether you finished it and whether you tapped through to the opportunity. For Instagram Reels, which open on Instagram, we record only the tap.</li>
        <li><strong>Who-viewed-what analytics for organisations:</strong> organisations can see aggregate counts for their listings and Reels, and the <strong>name</strong> of Runners who viewed, watched or engaged with them. We never show organisations your email address, phone number, CV or other contact details through these analytics.</li>
        <li><strong>Notifications:</strong> the emails and in-app notifications we send you, whether they were delivered, and your notification preferences.</li>
        <li><strong>Technical data:</strong> IP address, device and browser type, and timestamps, used for security, rate limiting and fixing faults.</li>
      </ul>
      <h3>Payments</h3>
      <p>If you subscribe to Twual Pro, payment is processed by <strong>Paystack</strong> or <strong>Flutterwave</strong> (we use one, and the other as a backup when the first is unavailable). We receive a payment reference, the amount, the plan, the status and limited card details (such as the card type and last four digits). We never see or store your full card number or PIN.</p>
      <h3>Cookies and on-device storage</h3>
      <p>We do not use advertising cookies or third-party trackers. The app uses your browser's local storage to keep you signed in (session tokens), to remember preferences, and to cache public data such as the figures shown on our home page. The installable app also stores the app's files on your device so it can open offline. Embedded YouTube players are loaded from youtube-nocookie.com; when you play a Reel, Google may set its own storage under its own policy.</p>
    </> },
    { id: 'purposes', heading: 'Why we use it, and our lawful bases', body: <>
      <p>Under section 25 of the NDPA we rely on the following lawful bases:</p>
      <div className="legal-table" role="table" aria-label="Purposes and lawful bases">
        <div role="row" className="legal-row legal-row-head"><span role="columnheader">Purpose</span><span role="columnheader">Lawful basis</span></div>
        {[
          ['Create and run your account, show your Line, Locks, Trail and Reels', 'Contract (providing the service you asked for)'],
          ['Rank opportunities using your profile and CV', 'Contract; consent for any CV you choose to upload, which you can withdraw by deleting it'],
          ['Apply the free daily limit and provide Twual Pro', 'Contract'],
          ['Take payments, prevent payment fraud, keep financial records', 'Contract; legal obligation (tax and accounting law)'],
          ['Watch tracking and showing organisations who viewed their content (name only)', 'Legitimate interests (helping organisations reach the right people and measure their listings), balanced by name-only sharing and your right to object'],
          ['Verify organisations and review listings (Trustcore)', 'Legitimate interests (protecting Runners from scams)'],
          ['Security, rate limiting, abuse prevention and fault fixing', 'Legitimate interests; legal obligation to keep data secure'],
          ['Service emails such as verification, password reset, deadline reminders you set', 'Contract'],
          ['Weekly digests and product news', 'Consent, which you can withdraw in notification settings or with the unsubscribe link'],
          ['Responding to legal requests and enforcing our Terms', 'Legal obligation; legitimate interests'],
        ].map(([purpose, basis]) => <div role="row" className="legal-row" key={purpose}><span role="cell">{purpose}</span><span role="cell">{basis}</span></div>)}
      </div>
      <p>We do not sell your personal data and we do not use it for third-party advertising. Ranking your Line is automated, but it only decides the order in which you see opportunities. It does not produce decisions with legal or similarly significant effects on you, and organisations make their own selection decisions.</p>
    </> },
    { id: 'sharing', heading: 'Who we share it with', body: <>
      <p>We share personal data only as described here:</p>
      <ul>
        <li><strong>Organisations:</strong> aggregate statistics, and the names of Runners who engaged with their content, as described above. When you apply, you do so on the organisation's own site and share data with them directly under their terms.</li>
        <li><strong>Service providers (processors)</strong> that host and run Twual for us under written contracts, listed in the next section.</li>
        <li><strong>Authorities</strong> where Nigerian law requires it, or to protect people from fraud or harm.</li>
        <li><strong>A buyer or successor</strong> if Twual is reorganised or sold, in which case this policy continues to apply to your data.</li>
      </ul>
    </> },
    { id: 'transfers', heading: 'Processors and cross-border transfers', body: <>
      <p>Some of our providers store or process data outside Nigeria. Under sections 41 to 43 of the NDPA and the GAID, we transfer personal data abroad only where the destination provides an adequate level of protection, or with appropriate safeguards such as contractual clauses that bind the provider to NDPA-equivalent standards, or where another lawful condition applies.</p>
      <div className="legal-table" role="table" aria-label="Processors">
        <div role="row" className="legal-row legal-row-head"><span role="columnheader">Provider</span><span role="columnheader">What it does</span></div>
        {[
          ['Supabase (PostgreSQL)', 'Main database: accounts, profiles, activity, billing records'],
          ['MongoDB Atlas', 'Snapshots of public opportunity pages and text extraction results'],
          ['Cloudflare R2', 'File storage: CVs and verification evidence (private), organisation logos and banners (public)'],
          ['Amazon Web Services', 'Runs our servers and background jobs'],
          ['Resend', 'Sends our emails'],
          ['Paystack', 'Processes Twual Pro payments'],
          ['Flutterwave', 'Processes Twual Pro payments (backup provider)'],
          ['Google', 'Google sign-in, if you choose it'],
          ['YouTube (Google)', 'Plays embedded Reels'],
          ['Vercel', 'Hosts the website and app files'],
        ].map(([provider, role]) => <div role="row" className="legal-row" key={provider}><span role="cell">{provider}</span><span role="cell">{role}</span></div>)}
      </div>
      <p>Each provider may process data in the United States, the European Union or other regions. You can ask {DPO} for details of the safeguards for a specific provider.</p>
    </> },
    { id: 'retention', heading: 'How long we keep it', body: <>
      <ul>
        <li><strong>Your account, profile, Locks, Trail and CV:</strong> while your account is open. When you delete your account we delete or anonymise this data, normally within 30 days, except what we must keep by law.</li>
        <li><strong>Email delivery records:</strong> 365 days, then deleted automatically.</li>
        <li><strong>Snapshots of public opportunity pages:</strong> 180 days, then deleted automatically.</li>
        <li><strong>One-time links</strong> (email verification, password reset, invitations): deleted automatically 2 days after they expire.</li>
        <li><strong>Payment and invoice records:</strong> as long as Nigerian tax and accounting law requires (generally six years).</li>
        <li><strong>Organisation verification evidence:</strong> while the organisation is active on Twual, and for up to two years after, so we can deal with complaints and fraud.</li>
        <li><strong>Security logs:</strong> no longer than needed to investigate incidents, generally under 90 days.</li>
      </ul>
    </> },
    { id: 'rights', heading: 'Your rights', body: <>
      <p>Under the NDPA you have the right to:</p>
      <ul>
        <li>be informed about how we use your data (this policy);</li>
        <li>access your data and get a copy of it in a portable format;</li>
        <li>correct inaccurate or incomplete data;</li>
        <li>have your data deleted;</li>
        <li>restrict or object to processing based on legitimate interests, including watch tracking and name-only analytics shared with organisations;</li>
        <li>withdraw consent at any time, without affecting earlier processing;</li>
        <li>not be subject to a decision based solely on automated processing that significantly affects you;</li>
        <li>complain to the NDPC.</li>
      </ul>
      <h3>How to exercise them</h3>
      <p>Signed in, open your account settings to <strong>export your data</strong> or <strong>delete your account</strong>, change your profile, remove your CV and manage notifications. For anything else, email {DPO} from the address on your account. We reply within 30 days, may ask you to confirm your identity, and do not charge for reasonable requests.</p>
    </> },
    { id: 'children', heading: 'Children', body: <p>Twual is for people aged <strong>16 and over</strong>. We do not knowingly collect data from anyone younger. If you believe a child under 16 has an account, tell {DPO} and we will delete it. Where the NDPA treats a user as a child, we will ask for consent from a parent or guardian.</p> },
    { id: 'security', heading: 'Security', body: <>
      <p>We protect your data with encryption in transit (HTTPS) and at rest at our storage providers, hashed passwords, short-lived sign-in tokens, private storage for CVs and evidence, access limited to staff who need it, rate limiting, and logging of administrative actions.</p>
      <p>No system is perfectly secure. If a breach is likely to put your rights at risk, we will notify the NDPC within 72 hours of becoming aware of it and tell affected users without undue delay, as section 40 of the NDPA requires.</p>
    </> },
    { id: 'changes', heading: 'Changes to this policy', body: <p>We will post changes here and update the effective date. If a change materially affects how we use your data, we will tell you by email or in the app before it takes effect.</p> },
    { id: 'complaints', heading: 'Contact and complaints', body: <>
      <p>Questions or complaints: {DPO}.</p>
      <p>If you are not satisfied with our response, you can complain to the <strong>Nigeria Data Protection Commission</strong> (ndpc.gov.ng).</p>
    </> },
  ],
}

const terms: LegalDoc = {
  title: 'Terms of Service',
  kicker: 'TERMS',
  summary: 'The agreement between you and Twual when you use the website, the app, Twual Free or Twual Pro.',
  sections: [
    { id: 'agreement', heading: 'The agreement', body: <>
      <p>These Terms are an agreement between you and <strong>{ENTITY}</strong> ("Twual", "we"). By creating an account or using Twual you agree to them, to our <a href="/privacy">Privacy Policy</a> and to our <a href="/refunds">Refund Policy</a>. If you do not agree, do not use Twual.</p>
    </> },
    { id: 'eligibility', heading: 'Who can use Twual', body: <p>You must be at least 16 years old. If you use Twual for an organisation, you confirm that you are authorised to act for it and that it accepts these Terms.</p> },
    { id: 'accounts', heading: 'Your account', body: <ul>
      <li>Give accurate information and keep it up to date.</li>
      <li>Keep your password private. You are responsible for activity on your account. Tell us at {HELLO} if you think someone else has accessed it.</li>
      <li>One person, one account. Do not sell, share or transfer your account.</li>
      <li>You can delete your account at any time from your account settings.</li>
    </ul> },
    { id: 'plans', heading: 'Twual Free and Twual Pro', body: <>
      <p><strong>Twual Free</strong> lets you see up to <strong>5 distinct opportunities each day</strong> across every category, including scholarships, counted per calendar day in Nigerian time (WAT). The count resets at midnight WAT. Reels do not count towards the limit. Anyone can open a single opportunity shared by link.</p>
      <p><strong>Twual Pro</strong> costs <strong>₦999 per month</strong> or <strong>₦11,389 per year</strong> (where offered, <strong>$0.99 per month</strong> or <strong>$11.29 per year</strong>), or the price shown at checkout, and gives you unlimited opportunities each day, early alerts, application reminders and priority support. We may change features or prices; price changes apply from your next billing period and we will tell you at least 14 days before.</p>
    </> },
    { id: 'payments', heading: 'Payments and auto-renewal', body: <ul>
      <li>Payments are processed by Paystack or Flutterwave in Nigerian naira or, where offered, US dollars. By subscribing you also accept the terms of the provider shown at checkout.</li>
      <li>Twual Pro <strong>renews automatically</strong> every month, or every year on the yearly plan, and your payment method is charged at the start of each period until you cancel.</li>
      <li>If a renewal payment fails, we may retry it. If it still fails, your account returns to Twual Free.</li>
      <li>Prices include any taxes we are required to charge unless stated otherwise.</li>
    </ul> },
    { id: 'cancel', heading: 'Cancelling', body: <p>You can cancel Twual Pro at any time from the billing page in your account. Cancellation takes effect at the <strong>end of the period you have already paid for</strong>; you keep Pro until then and are not charged again. Refunds are covered by our <a href="/refunds">Refund Policy</a>.</p> },
    { id: 'use', heading: 'Acceptable use', body: <>
      <p>You must not:</p>
      <ul>
        <li>scrape, copy in bulk, resell or republish listings or Reels, or use bots to get around the daily limit;</li>
        <li>break, probe or overload our systems, or access accounts or data that are not yours;</li>
        <li>impersonate anyone, or create accounts to evade a suspension;</li>
        <li>post or send anything unlawful, fraudulent, hateful, harassing or misleading;</li>
        <li>use information about other Runners for anything other than the opportunity it relates to.</li>
      </ul>
      <p>We may remove content, limit features, or suspend or close accounts that break these Terms, and we will tell you why unless the law or safety prevents it.</p>
    </> },
    { id: 'organisations', heading: 'Rules for organisations', body: <>
      <p>If you post opportunities or Reels, you promise that:</p>
      <ul>
        <li><strong>you will never ask Runners to pay</strong> to apply, to be shortlisted, for "processing", for training as a condition of selection, or for anything similar. This is the rule we enforce most strictly;</li>
        <li>every listing is real, truthful and current, and states eligibility, benefits and deadlines accurately;</li>
        <li>application links go to your official application route;</li>
        <li>you have the rights to everything you upload, including logos, banners and videos;</li>
        <li>you will use the names of Runners shown in your analytics only to understand reach, and will not contact, profile or market to them using that information;</li>
        <li>verification evidence you submit is genuine.</li>
      </ul>
      <p>Verified organisations' posts publish without prior review. If we find a breach, we may unpublish content, remove verification, and suspend the organisation, which takes all of its content off Twual. We may report fraud to the authorities.</p>
    </> },
    { id: 'content', heading: 'Your content and ours', body: <p>You keep ownership of what you upload. You give Twual a non-exclusive, royalty-free licence to host, display and process it to run the service (for example to show an organisation's listing or to rank your Line from your CV). Twual's name, mark, design and software belong to us.</p> },
    { id: 'links', heading: 'Third-party sites', body: <p>Listings link to sites run by organisations, and Reels are played by YouTube or opened on Instagram. Those sites have their own terms and privacy policies and we are not responsible for them. Apply only through official channels and never pay anyone to apply.</p> },
    { id: 'disclaimer', heading: 'No guarantee of outcomes', body: <p>Twual helps you find opportunities. <strong>We do not guarantee that you are eligible for, will be selected for, or will receive any opportunity</strong>, and Fit Scores are estimates. Organisations make their own decisions. We review listings carefully, but we cannot promise every detail is correct or current; always check the official page. Twual is provided "as is" and "as available".</p> },
    { id: 'liability', heading: 'Liability', body: <p>To the extent Nigerian law allows, Twual is not liable for indirect or consequential loss, lost opportunities, or the acts of organisations or other third parties, and our total liability to you for any claim is limited to the amount you paid us in the 12 months before the claim, or ₦10,000 if greater. Nothing in these Terms limits liability that cannot be limited by law, including for fraud, or your rights under the Federal Competition and Consumer Protection Act 2018.</p> },
    { id: 'law', heading: 'Governing law and disputes', body: <p>These Terms are governed by the laws of the Federal Republic of Nigeria. Please contact us first so we can try to resolve any dispute informally within 30 days. If we cannot, the courts of Nigeria have jurisdiction.</p> },
    { id: 'changes', heading: 'Changes', body: <p>We may update these Terms. We will post the new version here with a new effective date and, for material changes, tell you at least 14 days before they apply. If you keep using Twual after that, the new Terms apply.</p> },
    { id: 'contact', heading: 'Contact', body: <p>{ENTITY}. Email {HELLO}.</p> },
  ],
}

const refunds: LegalDoc = {
  title: 'Refund Policy',
  kicker: 'REFUNDS',
  summary: 'How cancelling and refunds work for Twual Pro.',
  sections: [
    { id: 'plan', heading: 'Monthly or yearly', body: <p>Twual Pro is billed in advance through Paystack or Flutterwave, either monthly (₦999, or $0.99 where offered) or yearly (₦11,389, or $11.29 where offered), or at the price shown at checkout, and renews automatically until you cancel.</p> },
    { id: 'cancel', heading: 'Cancel any time', body: <p>Cancel from the billing page in your account. Your cancellation takes effect at the <strong>end of the current billing period</strong>: you keep Pro until then and you will not be charged again. We do not give partial refunds for unused days in a period.</p> },
    { id: 'eligible', heading: 'When we refund', body: <>
      <p>We will refund you in full if, within <strong>14 days</strong> of the charge, you tell us about:</p>
      <ul>
        <li>a <strong>duplicate charge</strong> for the same period;</li>
        <li>an <strong>erroneous charge</strong>, for example a charge after you had cancelled, a wrong amount, or a charge you did not authorise;</li>
        <li>a payment that went through but Pro was never activated on your account, and we cannot fix it.</li>
      </ul>
      <p>We may also refund in other cases at our discretion, and nothing here limits your rights under Nigerian consumer protection law.</p>
    </> },
    { id: 'request', heading: 'How to ask for a refund', body: <ol>
      <li>Email <a href="mailto:hello@twual.com?subject=Refund%20request">hello@twual.com</a> from the address on your Twual account, with the subject "Refund request".</li>
      <li>Include the date, the amount and the payment reference from your receipt or the billing page.</li>
      <li>We reply within 5 working days. Approved refunds go back to the original payment method through the provider that took the payment (Paystack or Flutterwave); your bank may take 5 to 10 working days to show it.</li>
    </ol> },
    { id: 'chargebacks', heading: 'Chargebacks', body: <p>Please contact us before disputing a charge with your bank. We can usually fix billing problems faster, and a chargeback may pause your Pro access while it is investigated.</p> },
    { id: 'contact', heading: 'Contact', body: <p>{ENTITY}. Email {HELLO}.</p> },
  ],
}

export const legalDocs: Record<LegalKind, LegalDoc> = { privacy, terms, refunds }
