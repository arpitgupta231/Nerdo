import { Attribution } from "@/components/attribution";
import {
  PolicyShell,
  SupportContact,
  supportName,
} from "@/components/policy-shell";

export const metadata = { title: "Credits" };

export default function Credits() {
  return (
    <PolicyShell title="Credits">
      <section>
        <h2>Movies and TV</h2>
        <p>
          Screen catalogue information and associated images are sourced from
          The Movie Database (TMDB).
        </p>
        <div className="mt-3">
          <Attribution />
        </div>
      </section>
      <section>
        <h2>Music catalogues</h2>
        <p>
          Artist, release and track information comes from the{" "}
          <a href="https://performance-partners.apple.com/search-api">
            iTunes Search API
          </a>{" "}
          (US store) and <a href="https://musicbrainz.org/">MusicBrainz</a>. See
          the{" "}
          <a href="https://musicbrainz.org/doc/About/Data_License">
            MusicBrainz data license
          </a>
          . These catalogue listings do not stream or supply music recordings.
        </p>
        <p className="mt-3">
          Structured descriptions and catalogue links may come from{" "}
          <a href="https://www.wikidata.org/wiki/Wikidata:Licensing">
            Wikidata (CC0)
          </a>
          . Artist photographs may come from{" "}
          <a href="https://commons.wikimedia.org/">Wikimedia Commons</a>, with
          the individual image’s creator and license credit shown at display.{" "}
          <a href="https://musicbrainz.org/doc/Cover_Art_Archive">
            Cover Art Archive
          </a>{" "}
          is an artwork source; individual images are subject to their own
          rights. Album artwork is unavailable where permission has not been
          verified.
        </p>
      </section>
      <section>
        <h2>Rights and attribution</h2>
        <p>
          Nerdo is independent and uses catalogue sources for noncommercial
          discovery in this beta. Third-party names, marks and media belong to
          their respective owners. To report a rights or attribution issue,
          contact {supportName}, Nerdo’s support contact, at <SupportContact />
          with the relevant Nerdo URL and supporting details.
        </p>
      </section>
    </PolicyShell>
  );
}
