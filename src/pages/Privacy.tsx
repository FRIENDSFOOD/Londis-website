import { usePageMeta } from "@/lib/usePageMeta";
import PageHeader from "@/components/PageHeader";
import { site, emailHref } from "@/config/site";

export default function Privacy() {
  usePageMeta("Privacy & Cookies");
  return (
    <>
      <PageHeader eyebrow="Legal" title="Privacy & Cookies Policy" />
      <section className="section">
        <div className="container max-w-3xl space-y-8 text-ink/80 [&_h2]:mb-3 [&_h2]:text-2xl [&_h2]:text-ink [&_li]:ml-5 [&_li]:list-disc [&_p]:leading-relaxed">
          <p className="text-sm text-ink/70">
            Last updated: {new Date().toLocaleDateString("en-GB", { month: "long", year: "numeric" })}
          </p>

          <div>
            <h2>Who we are</h2>
            <p>
              This website is operated by {site.companyName} (registered in England &amp; Wales, company number{" "}
              {site.companyNumber}), trading as "{site.tradingAs}", of {site.address.full}. We are the data controller
              for any personal information collected through this website, and we are registered with the Information
              Commissioner's Office (ICO) under registration number {site.icoNumber}. You can contact us
              {site.email ? ` at ${site.email},` : ""} on {site.phone}, or on WhatsApp at {site.whatsapp}.
            </p>
          </div>

          <div>
            <h2>What information we collect</h2>
            <ul className="space-y-1">
              <li>Details you give us through our contact form, such as your name, email address and message.</li>
              <li>Messages you send us on WhatsApp, which are also handled under WhatsApp's own privacy policy.</li>
              <li>
                Details you give us when applying for a job, such as your name, contact details, availability and any
                information you choose to share.
              </li>
              <li>Basic technical information needed to deliver the website, such as your browser type.</li>
            </ul>
          </div>

          <div>
            <h2>How we use your information</h2>
            <p>
              We use your information only to reply to your enquiry or to consider your job application. Our lawful
              bases are our legitimate interests in responding to you and, for job applications, taking steps at your
              request before entering into a contract. We do not sell your data or use it for marketing without your
              consent.
            </p>
          </div>

          <div>
            <h2>How long we keep it</h2>
            <p>
              Enquiries are kept for up to 12 months. Job applications and registered interest are kept as described in
              the job applicants section above.
            </p>
          </div>

          <div id="careers" className="scroll-mt-28 rounded-2xl bg-brand-light p-6">
            <h2>Job applicants and registered interest</h2>
            <p>
              When you apply for a job or register your interest on our Careers page, FRIENDS FOOD RETAIL LIMITED
              (trading as Londis, 105 Bath Lane, Leicester LE3 5AU) is the controller of your information.
            </p>
            <ul className="mt-3 space-y-1">
              <li>
                <strong>What we collect:</strong> your name, email, mobile number, preferred branch, the role or type of
                work you want, full/part-time preference, availability, previous experience, your answer to the
                right-to-work question, anything else you choose to tell us, and your CV if you upload one.
              </li>
              <li>
                <strong>What we don't ask for:</strong> passports, visas or National Insurance numbers. We only check
                right-to-work documents if we offer you a job.
              </li>
              <li>
                <strong>Why:</strong> to consider you for work with us, contact you about it, and arrange interviews.
                Our lawful basis is taking steps at your request before entering into a contract, and our legitimate
                interest in recruiting staff.
              </li>
              <li>
                <strong>Who sees it:</strong> only the managers responsible for recruitment. Your details and CV are
                stored privately on Cloudflare (our website host) and can only be opened after a secure sign-in. We also
                receive an email notification without your CV attached.
              </li>
              <li>
                <strong>How long:</strong> registered interest is kept for 6 months, then deleted automatically.
                Applications are deleted 6 months after a final decision. If you join us, your application becomes part
                of your staff record.
              </li>
              <li>
                <strong>Spam protection:</strong> our forms use Cloudflare Turnstile to check that a real person is
                sending them. It runs in the background and does not use advertising cookies. See the{" "}
                <a
                  href="https://www.cloudflare.com/turnstile-privacy-policy/"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Turnstile privacy addendum
                </a>
                .
              </li>
              <li>
                <strong>Your choices:</strong> you can withdraw at any time, or ask us to update or delete your details,
                by emailing <a href={emailHref("Data request")}>info@friendsfood.co.uk</a> with your reference number.
              </li>
            </ul>
          </div>

          <div>
            <h2>Sharing your information</h2>
            <p>
              We may use trusted service providers (for example, website hosting and form-handling services) who process
              data on our behalf under appropriate safeguards. We will only otherwise share information where the law
              requires it.
            </p>
          </div>

          <div>
            <h2>Your rights</h2>
            <p>
              Under UK data protection law you have the right to access, correct or delete your personal data, to object
              to or restrict its use, and to data portability. To exercise these rights, please contact us. If you are
              unhappy with how we handle your data, you can complain to the Information Commissioner's Office (ICO) at
              ico.org.uk.
            </p>
          </div>

          <div id="visitor-statistics" className="scroll-mt-28">
            <h2>Visitor statistics</h2>
            <p>
              To know how many people use our website, we count page views without cookies. For each day, a visitor is
              recognised only by a one-way code made from their internet address and browser together with a random key
              that changes every day and is deleted after two days, so we cannot identify you or follow you from day to
              day. We keep only daily totals (number of visitors and page views, which pages were viewed, the type of
              website you came from, and whether you used a phone), for about 13 months. If your browser sends a "Do Not
              Track" or "Global Privacy Control" signal, you are not counted. Our lawful basis is legitimate interests:
              understanding how our website is used so we can improve it.
            </p>
          </div>

          <div id="cookies" className="scroll-mt-28">
            <h2>Cookies</h2>
            <p>
              Our website does not use advertising, analytics or tracking cookies, and our fonts are hosted on our own
              site. The map is only loaded if you press "Show map"; it is provided by Google Maps, which may then set
              its own cookies (see Google's privacy policy). Our food hygiene rating badge is an image loaded from the
              Food Standards Agency's website. Links to WhatsApp and delivery apps take you to those services, which
              have their own privacy policies. You can block or delete cookies at any time in your browser settings.
            </p>
          </div>

          <div>
            <h2>Changes to this policy</h2>
            <p>We may update this policy from time to time. Any changes will be posted on this page.</p>
          </div>
        </div>
      </section>
    </>
  );
}
