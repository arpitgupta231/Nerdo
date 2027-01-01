import Link from "next/link";
import {
  PolicyShell,
  SupportContact,
  supportName,
} from "@/components/policy-shell";

export const metadata = { title: "Privacy" };

export default function Privacy() {
  return (
    <PolicyShell title="Privacy">
      <section>
        <h2>About this notice</h2>
        <p>
          Nerdo is a feedback-stage catalogue, library and community app. This
          notice explains how we use your information when you visit or create
          an account.
        </p>
      </section>
      <section>
        <h2>What we collect and why</h2>
        <ul>
          <li>
            Account identifiers, email and authentication information to sign
            you in and protect your account. Supabase handles email and password
            authentication. If you choose Google sign-in, Supabase receives
            basic Google identity information such as your account identifier,
            email and profile information (name or photo where supplied) for
            authentication. Nerdo does not receive your Google password or
            request access to Gmail or Drive. You can revoke Google access in
            your Google Account.
          </li>
          <li>
            Your handle, display name, optional biography and any stored avatar
            to maintain your profile. Your email and profile details are shown
            to you by default; participating in Feed makes your handle visible
            to eligible participants through member profiles and search.
          </li>
          <li>
            Your ratings, favourites, watchlist, private reviews, diary and
            collections to keep your Library and calculate your private Taste
            portrait. Ratings contribute to title-level aggregate averages and
            counts.
          </li>
          <li>
            If you join Feed, your posts, chosen audience, replies, reactions,
            follows, blocks, community membership and matching choices support
            social features and safety. Reports may contain a snapshot of
            reported material for moderation.
          </li>
          <li>
            Technical request information, network identifiers and service logs
            may be processed to operate and protect the service, troubleshoot
            errors and prevent abuse.
          </li>
        </ul>
      </section>
      <section>
        <h2>Control what you share</h2>
        <p>
          Feed participation and taste matching are optional. Choose Feed for
          participating members, Followers for people who follow you, or a
          community you have joined. Posting a review includes its media tag and
          current rating, if any. Save privately keeps the review out of shared
          feeds. Existing Only me and Mutuals permissions stay in place until
          you change them. Edits and rating changes update that post. Deleting
          the review removes the post and its replies. Rating alone creates no
          post. Member profiles show the social handle, follower and following
          counts and lists that the viewing participant is allowed to see, and
          posts within their current audiences. Sharing your overview is off by
          default. If you opt in, eligible participants can see your display
          name, biography and up to three current saved favourite films and
          albums in your overview. Separately, you can preview and opt in on
          Taste to show a class, an optional trait, media mix and supported
          genres and creators to eligible Feed members. This updates
          automatically. You can turn either option off at any time. Other
          Library and Taste data remain private. Blocking hides both members
          from one another’s profiles and connection lists. Posts sent to a
          community are also limited by community membership. Media tags do not
          change the destination or audience: eligible tagged posts may appear
          on the related media detail page, but private Library reviews stay
          private. Replies and hearts follow the post’s current visibility.
          Shared content can be copied by other people, and reports can show a
          snapshot to authorized moderators even after an audience change.
        </p>
        <p className="mt-3">
          You can edit your profile, change post audiences, delete your posts
          and replies, leave communities or Feed, block members and turn
          matching off. Leaving Feed deletes your social posts, replies,
          reactions and follows; blocks remain. Leaving also turns off overview
          and Taste sharing. Only the overlap of selected genres appears in
          matching, not your private Library or whole Taste portrait. Others may
          infer interests by changing their own selections.
        </p>
      </section>
      <section>
        <h2>Cookies, local storage and other services</h2>
        <p>
          Essential session cookies keep you signed in. Your browser may
          remember theme and recent searches locally; you can remove this
          information through your browser’s site settings. Nerdo uses Vercel
          for hosting, Supabase for authentication and account data, and Upstash
          to cache public catalogue metadata and coordinate requests. Search
          terms are sent to the relevant catalogue provider. TMDB, Apple’s US
          iTunes catalogue, MusicBrainz and Wikimedia services supply metadata
          or images. Your browser may contact image or metadata providers
          directly, revealing network information such as IP address. The public
          deployment does not connect to your Spotify listening history. See{" "}
          <Link href="/credits">Credits</Link> for data sources.
        </p>
      </section>
      <section>
        <h2>Retention and your choices</h2>
        <p>
          Account and saved activity are kept while needed to provide your
          account. To request a copy, correction or deletion of your data, or
          withdraw consent, email <SupportContact /> from your account email;
          include your handle and request, not your password. Account removal is
          handled manually after verifying ownership. Technical logs and backups
          may persist for their configured retention periods, and particular
          records may need to be retained for safety or legal obligations.
          Contact us for details. The app is in beta and saved data may not be
          available indefinitely.
        </p>
      </section>
      <section>
        <h2>Questions and complaints</h2>
        <p>
          For privacy, safety or account removal requests, contact {supportName}
          , Nerdo’s designated grievance and privacy contact, at{" "}
          <SupportContact />. We may ask for information necessary to verify a
          request. If you suspect a security issue, contact us privately rather
          than posting credentials or personal data.
        </p>
      </section>
    </PolicyShell>
  );
}
