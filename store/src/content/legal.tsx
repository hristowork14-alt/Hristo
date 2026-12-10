import { StoreContactEmail, StoreName } from "@/components/StoreInfo";
import { brand } from "@/config/brand";

/**
 * Legal documents. They are starting drafts, written for an EU (Bulgarian) seller
 * serving mainly US customers. Have a qualified lawyer review them before launch.
 * Placeholders in [BRACKETS] come from src/config/brand.ts.
 */

const L = brand.legal;
const Seller = () => (
  <>
    {L.companyName}, {L.companyAddress}, {L.country}. Company registration number: {L.registrationNumber}. VAT number: {L.vatNumber}. Email: <StoreContactEmail />
  </>
);

export interface LegalDoc {
  title: string;
  summary: string;
  body: React.ReactNode;
}

export const legalDocs: Record<string, LegalDoc> = {
  terms: {
    title: "Terms of Service",
    summary: "The agreement between you and us when you use the site, buy a book or join the membership.",
    body: (
      <>
        <h2>1. Who we are</h2>
        <p>
          This website (<StoreName />) is operated by <Seller />. “We”, “us” and “our” mean {L.companyName}. By creating an account, buying or using the site you agree to these Terms.
        </p>

        <h2>2. Our books are written with AI</h2>
        <p>
          All books sold on this site are published under our imprint, {brand.imprint}. They are written with artificial-intelligence tools and then selected, edited and reviewed by
          our team. No human author is credited because none wrote the text. Non-fiction titles are general information only and are not medical, legal, financial, tax or other
          professional advice. Always consult a qualified professional about your own situation.
        </p>

        <h2>3. Accounts</h2>
        <p>
          You need an account to buy and download. You must be at least 18 years old (or the age of majority where you live) to make purchases. Keep your password safe; you are
          responsible for activity in your account. Tell us promptly if you think someone else has accessed it.
        </p>

        <h2>4. Prices, payment and taxes</h2>
        <p>
          Prices are shown in US dollars or euros. Payment is handled by Stripe through its Link service, which acts as merchant of record (reseller) for your purchase. That means
          Stripe/Link processes your payment, calculates and collects any sales tax or VAT, and issues your receipt; the charge appears on your statement as “LINK.COM*” followed by
          our name. Stripe’s and Link’s own terms also apply to the payment. We never see your full card details. Discount codes have the conditions shown when they are issued;
          one code per order.
        </p>

        <h2>5. Delivery and your licence</h2>
        <p>
          Books are delivered as PDF files through My Library immediately after payment is confirmed. Each copy is generated for you and marked with your email address and a
          reference number. When you buy a book you receive a personal, non-exclusive, non-transferable licence to download it and read it on your own devices, for as long as you
          like. You may not share, resell, upload, publicly distribute or remove the personal marking from the files. Each purchase includes a set number of downloads (shown in
          your library); we will reasonably help if you need more.
        </p>

        <h2>6. Right of withdrawal for digital content</h2>
        <p>
          If you are a consumer in the EU or UK you normally have 14 days to withdraw from an online purchase. For digital content supplied immediately, that right ends once the
          download is made available, provided you have expressly asked for immediate delivery and acknowledged that you lose the right. We ask for this consent with a required
          checkbox before payment and confirm it in your order email. This does not affect your rights if a file is faulty or not as described — see our Refund Policy.
        </p>

        <h2>7. Membership ({brand.membershipName})</h2>
        <p>
          The membership is a monthly subscription that renews automatically at the price shown when you join until you cancel. While it is active you may download any book in
          the library, subject to a fair-use limit per title per billing month. You can cancel at any time from your account page; cancellation stops future renewals and your
          access continues until the end of the period already paid for. We will tell you at least 30 days in advance of any price change, and you can cancel before it applies.
          PDFs downloaded during an active membership may be kept for personal use under the same licence as purchased books; new downloads stop when the membership ends.
        </p>

        <h2>8. Reviews</h2>
        <p>
          Only customers who bought a book or have an active membership can review it. Reviews must be honest, lawful and about the book. We may remove reviews that are abusive,
          off-topic, contain personal data or break the law. We never write, buy or alter reviews.
        </p>

        <h2>9. Acceptable use</h2>
        <p>
          Do not misuse the site: no attempts to break security, scrape the catalogue at scale, bypass download limits, or use the site for anything unlawful. We may suspend
          accounts that do.
        </p>

        <h2>10. Our liability</h2>
        <p>
          We take care to make our books accurate and useful, but AI-assisted content can contain errors. To the extent the law allows, we are not liable for indirect or
          consequential loss, or for decisions you make based on a book’s content. Our total liability for any purchase is limited to the amount you paid for it. Nothing in these
          Terms limits liability that cannot be limited by law, or your statutory rights as a consumer.
        </p>

        <h2>11. Changes</h2>
        <p>We may update these Terms. The version in force when you buy applies to that purchase. We will notify members of material changes by email.</p>

        <h2>12. Law and disputes</h2>
        <p>
          These Terms are governed by {L.governingLaw}. If you are a consumer, you also keep the protection of the mandatory laws of the country where you live, and you may bring
          claims in your local courts. Please contact us first at <StoreContactEmail /> — most issues are resolved quickly.
        </p>
      </>
    ),
  },

  privacy: {
    title: "Privacy Policy",
    summary: "What personal data we collect, why, who we share it with, and your rights (GDPR and US state privacy laws).",
    body: (
      <>
        <h2>1. Controller</h2>
        <p>
          The controller of your personal data is <Seller />. For privacy questions or requests, email <StoreContactEmail />.
        </p>

        <h2>2. What we collect</h2>
        <ul>
          <li>
            <strong>Account data:</strong> email address, optional first name, password (stored only as a secure hash by our authentication provider), or your Google account
            email and name if you sign in with Google.
          </li>
          <li>
            <strong>Purchase data:</strong> what you bought, prices, currency, discount codes, order and subscription status, and the date you accepted immediate delivery. Card
            details are collected by Stripe/Link, not by us.
          </li>
          <li>
            <strong>Library data:</strong> which books you own and when you downloaded them. Each downloaded file contains your email address and a reference number.
          </li>
          <li>
            <strong>Reviews and messages:</strong> reviews you publish (shown with your first name) and messages you send through the contact form.
          </li>
          <li>
            <strong>Technical data:</strong> essential cookies to keep you signed in and remember your currency; basic server logs (IP address, browser) kept for security; and
            anonymous, cookie-free page statistics from Vercel Analytics.
          </li>
        </ul>

        <h2>3. Why we use it (legal bases)</h2>
        <ul>
          <li>To create your account, deliver books, run your membership and provide support — performance of our contract with you.</li>
          <li>To keep tax and accounting records — legal obligation.</li>
          <li>To prevent fraud and unauthorised sharing (including the personal marking on PDFs) and to keep the site secure — our legitimate interests.</li>
          <li>To send service emails (receipts, delivery, membership changes) — contract. We do not send marketing emails without your consent.</li>
        </ul>

        <h2>4. Who we share it with</h2>
        <p>We use trusted providers that process data on our behalf under data-processing agreements:</p>
        <ul>
          <li>Supabase — database, authentication and file storage.</li>
          <li>Stripe / Link — payments, tax calculation and receipts (as merchant of record, Stripe/Link is also an independent controller for payment data).</li>
          <li>Resend — sending transactional emails.</li>
          <li>Vercel — website hosting and anonymous analytics.</li>
          <li>Google — only if you choose “Continue with Google”.</li>
        </ul>
        <p>We do not sell your personal information and we do not share it for cross-context behavioural advertising.</p>

        <h2>5. International transfers</h2>
        <p>
          Some providers process data outside the European Economic Area, including in the United States. Where they do, transfers rely on the EU–US Data Privacy Framework or the
          European Commission’s Standard Contractual Clauses.
        </p>

        <h2>6. How long we keep it</h2>
        <p>
          Account and library data: while your account exists. Order records: as long as tax law requires (in Bulgaria, generally up to 10 years). Contact messages: up to 2
          years. Security logs: up to 90 days. Downloaded files are deleted from our storage shortly after each download.
        </p>

        <h2>7. Your rights</h2>
        <p>
          Under the GDPR you can ask to access, correct, delete or export your data, object to or restrict certain processing, and withdraw consent. You can also complain to a
          supervisory authority — in Bulgaria, the Commission for Personal Data Protection — or to the authority where you live.
        </p>
        <p>
          If you live in a US state with a consumer privacy law (for example California, Colorado, Connecticut, Virginia or others), you have the right to know what personal
          information we collect, to access, correct and delete it, and not to be discriminated against for using these rights. We do not sell or “share” personal information as
          those laws define it. To use any right, email <StoreContactEmail />; we will verify your request and reply within the time the law requires.
        </p>

        <h2>8. Security</h2>
        <p>
          Data is encrypted in transit, book files are kept in private storage, and downloads use short-lived links. No system is perfectly secure, but we work to protect your
          information and will notify you and the authorities of a breach where required.
        </p>

        <h2>9. Children</h2>
        <p>This site is not directed to children under 16, and we do not knowingly collect their data.</p>

        <h2>10. Changes</h2>
        <p>We will post updates here and change the date above. Significant changes will be notified by email.</p>
      </>
    ),
  },

  cookies: {
    title: "Cookie Policy",
    summary: "We only use essential cookies and similar storage. No advertising or tracking cookies.",
    body: (
      <>
        <h2>Essential cookies only</h2>
        <p>
          We use a small number of cookies and similar browser storage that are strictly necessary for the site to work. Because they are essential, they do not require consent,
          but we want you to know exactly what they are.
        </p>
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Purpose</th>
              <th>Duration</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>sb-…-auth-token</td>
              <td>Keeps you signed in (set by our authentication provider, Supabase).</td>
              <td>Session / up to 1 week, refreshed while you use the site</td>
            </tr>
            <tr>
              <td>currency</td>
              <td>Remembers whether you chose USD or EUR.</td>
              <td>1 year</td>
            </tr>
            <tr>
              <td>theme, cart:v1, cookie-notice, motion-pref (local storage)</td>
              <td>Remember your light/dark choice, your cart, that you’ve seen the cookie notice, and your motion preference. Stored only in your browser.</td>
              <td>Until you clear them</td>
            </tr>
          </tbody>
        </table>
        <h2>Analytics</h2>
        <p>We use Vercel Web Analytics, which counts page views without cookies and without identifying you.</p>
        <h2>Payments</h2>
        <p>When you go to checkout, Stripe’s payment page may set its own cookies for fraud prevention. Those are governed by Stripe’s cookie policy.</p>
        <h2>Managing cookies</h2>
        <p>You can delete or block cookies in your browser settings. If you block essential cookies you won’t be able to sign in or buy.</p>
      </>
    ),
  },

  refunds: {
    title: "Refund Policy",
    summary: "Ebooks are delivered instantly, so the 14-day withdrawal right ends at delivery — but we always fix or refund faulty files.",
    body: (
      <>
        <h2>Instant delivery and the withdrawal waiver</h2>
        <p>
          Our books are digital content delivered immediately. Before paying, you tick a box confirming that you want immediate delivery and that you understand you lose your
          14-day right of withdrawal once the download is made available. This is permitted under EU consumer law (Directive 2011/83/EU, Article 16(m)) and is confirmed in your
          order email. The same applies when a membership starts.
        </p>
        <h2>When we refund anyway</h2>
        <ul>
          <li>The file is faulty, incomplete or won’t open, and we can’t fix it within a reasonable time.</li>
          <li>The book is materially different from its description.</li>
          <li>You were charged twice for the same item, or bought a book you already owned through a bundle by mistake (tell us within 14 days).</li>
          <li>Any other case where the law entitles you to a remedy.</li>
        </ul>
        <p>Refunds go back to your original payment method through Stripe/Link and normally arrive within 5–10 business days. Refunded books are removed from your library.</p>
        <h2>Membership</h2>
        <p>
          You can cancel anytime from your account page. Cancelling stops future renewals; you keep access until the end of the month you’ve paid for. We don’t give partial
          refunds for unused time unless the law requires it, or the service didn’t work as promised.
        </p>
        <h2>How to ask</h2>
        <p>Email <StoreContactEmail /> with your order number and a short description. We reply within two business days.</p>
      </>
    ),
  },

  imprint: {
    title: "Legal Notice",
    summary: "Information about the company that operates this website.",
    body: (
      <>
        <h2>Service provider</h2>
        <p>
          {L.companyName}
          <br />
          {L.companyAddress}
          <br />
          {L.country}
        </p>
        <h2>Registration</h2>
        <p>
          Company registration number (UIC/EIK): {L.registrationNumber}
          <br />
          VAT number: {L.vatNumber}
          <br />
          Registered in the Commercial Register of the Registry Agency of Bulgaria.
        </p>
        <h2>Contact</h2>
        <p>
          Email: <StoreContactEmail />
          <br />
          Managing director(s): [NAME OF MANAGER(S)]
        </p>
        <h2>Payments</h2>
        <p>Payments are processed by Stripe through its Link service, which acts as merchant of record for purchases made on this site.</p>
        <h2>Consumer disputes</h2>
        <p>
          We aim to resolve every complaint directly — please contact us first. Consumers may also turn to the Bulgarian Commission for Consumer Protection or to the consumer
          authority in their own country.
        </p>
        <h2>About our content</h2>
        <p>All books published by {brand.imprint} are written with artificial intelligence and edited by our team. See “How our books are made”.</p>
      </>
    ),
  },

  copyright: {
    title: "Copyright & DMCA",
    summary: "Who owns the books, what your licence allows, and how to report infringement.",
    body: (
      <>
        <h2>Our content</h2>
        <p>
          The books, covers, website design and text on this site are published by {L.companyName}. Our books are written with the help of AI. Copyright protection for
          AI-generated material varies between countries and may be limited; we claim all rights we hold under applicable law, including in our selection, arrangement, editing,
          design and any human-written parts. Your licence to purchased books is described in our Terms of Service — in short: personal use, no sharing or reselling.
        </p>
        <h2>The personal marking on your files</h2>
        <p>
          Every download carries the buyer’s email address and a reference number. If we find our files shared publicly, we may contact the account holder, revoke access and take
          further steps.
        </p>
        <h2>Reporting infringement (DMCA and EU notices)</h2>
        <p>If you believe content on this site infringes your copyright, send a notice to our designated agent with:</p>
        <ol>
          <li>Your name, address, phone number and email.</li>
          <li>A description of the copyrighted work you believe is infringed.</li>
          <li>The URL(s) of the material on our site.</li>
          <li>A statement that you have a good-faith belief the use is not authorised by the owner, its agent or the law.</li>
          <li>A statement, under penalty of perjury, that the information is accurate and that you are the owner or authorised to act for the owner.</li>
          <li>Your physical or electronic signature.</li>
        </ol>
        <p>
          Designated agent: [DMCA AGENT NAME], {L.companyName}, {L.companyAddress}. Email: <StoreContactEmail />. (Before launch, register a designated agent with the US Copyright Office.)
        </p>
        <h2>Counter-notice</h2>
        <p>
          If your content was removed and you believe it was a mistake or misidentification, you may send a counter-notice with your contact details, identification of the
          material, a statement under penalty of perjury that you believe it was removed by mistake, consent to the jurisdiction of the appropriate court, and your signature.
        </p>
        <h2>Repeat infringers</h2>
        <p>We will close accounts of users who repeatedly infringe copyright.</p>
      </>
    ),
  },
};
