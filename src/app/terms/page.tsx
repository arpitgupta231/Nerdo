import Link from "next/link";
import {
  PolicyShell,
  SupportContact,
  supportName,
} from "@/components/policy-shell";

export const metadata = { title: "Terms & community guidelines" };

export default function Terms() {
  return (
    <PolicyShell title="Terms & community guidelines">
      <section>
        <h2>Using Nerdo</h2>
        <p>
          Nerdo is an early feedback beta for discovering culture, keeping a
          personal record and discussing it. Features and catalogue information
          can change, be incomplete or become unavailable. Protect your account
          and do not share access credentials. Read our{" "}
          <Link href="/privacy">Privacy notice</Link> before creating an
          account.
        </p>
      </section>
      <section>
        <h2>Community guidelines</h2>
        <p>
          Share original commentary and be considerate of others. The following
          are not allowed:
        </p>
        <ul className="mt-3">
          <li>
            Harassment, hate, threats, incitement, harassment of children,
            sexual exploitation or abuse of children, or non-consensual sexual
            material.
          </li>
          <li>
            Impersonation, scams, spam, deceptive or manipulated content
            presented as authentic, defamation, or disclosure of someone’s
            private information without permission.
          </li>
          <li>
            Copyright infringement, piracy links, unlawful content, malicious
            software, credential theft, automated abuse or attempts to access
            another person’s data or evade service limits.
          </li>
        </ul>
        <p className="mt-3">
          Use spoiler warnings where appropriate and respect audience choices.
          Do not post anything that you lack the rights or permission to share.
          You retain ownership of original posts; by posting you allow Nerdo to
          display and moderate the content in accordance with your selected
          audience and the operation of the service.
        </p>
      </section>
      <section>
        <h2>Safety and complaints</h2>
        <p>
          Use the in-app report controls for inappropriate posts or replies and
          block controls to stop interactions. Nerdo may hide content or
          restrict accounts that break these rules, threaten safety or violate
          the law. For urgent safety complaints, other grievances, appeals or
          copyright concerns, contact {supportName}, Nerdo’s designated
          grievance contact, at <SupportContact /> with relevant details. Do not
          send passwords or unnecessary personal data. If someone is in
          immediate danger, contact local emergency services.
        </p>
      </section>
      <section>
        <h2>Feedback and provider data</h2>
        <p>
          Beta feedback helps identify problems. Catalogue data and artwork come
          from third parties, are provided for discovery and can be inaccurate
          or missing. See <Link href="/credits">Credits</Link>. Do not scrape or
          redistribute protected content or use Nerdo to obtain unauthorized
          copies of music, shows or films.
        </p>
      </section>
    </PolicyShell>
  );
}
