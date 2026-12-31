import { cn } from "@/lib/utils";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowUpRight,
  Clapperboard,
  Tv,
  Mic2,
  UsersRound,
  Disc3,
  NotebookPen,
  ScanEye,
} from "lucide-react";
import { HomeActions } from "@/components/navigation";
import { accent } from "@/components/ui/editorial-styles";

const label = "text-xs font-extrabold uppercase tracking-[0.16em]";

function Cover() {
  return (
    <div className="relative isolate mx-auto w-[97%] max-w-[30rem] md:max-w-none">
      <svg
        aria-hidden="true"
        className="absolute top-[6%] right-0 -z-10 w-[78%] fill-ink"
        viewBox="0 0 400 400"
      >
        <circle cx="200" cy="200" r="200" />
        {Array.from({ length: 25 }, (_, i) => (
          <circle
            key={i}
            cx="200"
            cy="200"
            r={191 - i * 4}
            className="fill-none stroke-paper/40"
            strokeWidth={i % 6 === 0 ? 2 : 0.65}
          />
        ))}
        <circle cx="200" cy="200" r="80" className="fill-primary" />
        <circle cx="200" cy="200" r="10" className="fill-paper" />
      </svg>
      <div className="relative w-[78%] -rotate-3 border-2 border-ink bg-primary text-ink shadow-[4px_5px_0_var(--print-shadow)]">
        <svg
          aria-hidden="true"
          viewBox="0 0 400 400"
          className="w-full fill-paper"
        >
          {Array.from({ length: 24 }, (_, i) => (
            <path
              key={i}
              transform={`rotate(${i * 15} 200 196)`}
              d="M200 196 171 -110H208Z"
            />
          ))}
        </svg>
        <Image
          src="/groove.svg"
          alt="A grinning vinyl record strutting in orange sneakers"
          width={580}
          height={540}
          className="absolute -top-[2%] -left-[4%] w-[108%] max-w-none"
          unoptimized
          preload
        />
        <div
          aria-hidden="true"
          className="flex items-center justify-between border-t-2 bg-paper px-3 py-1.5 font-mono text-[10px] font-bold tracking-widest sm:text-xs"
        >
          <span>NERDO RECORDS</span>
          <span className="mx-4 h-1 flex-1 border-y" />
          <span>SIDE A</span>
        </div>
      </div>
    </div>
  );
}

function Hero() {
  return (
    <section
      aria-labelledby="cover-title"
      className="grid items-center gap-10 pt-5 pb-10 sm:gap-8 sm:py-12 md:grid-cols-[1.1fr_1fr] md:gap-7 lg:py-16"
    >
      <div>
        <div className={label + " mb-4 flex items-center gap-3 max-sm:mb-5"}>
          <span aria-hidden className="h-2 w-8 bg-primary" /> Movies / TV /
          Music
        </div>
        <h1
          id="cover-title"
          className="text-[clamp(2.8rem,16.5vw,6.5rem)] leading-[0.94] tracking-[-0.08em] md:text-[clamp(3.25rem,8.6vw,7.25rem)]"
        >
          Your taste,
          <br />
          on{" "}
          <em className="relative font-serif font-normal tracking-[-0.075em]">
            record
            <svg
              aria-hidden="true"
              viewBox="0 0 250 22"
              className="absolute -bottom-[.02em] left-0 w-full fill-primary"
            >
              <path d="M2 13Q127 -8 249 8L247 13Q137 9 7 22Z" />
            </svg>
          </em>
          .
        </h1>
        <p className="mt-5 max-sm:mt-7 max-w-[28rem] text-base leading-relaxed font-medium text-muted-foreground lg:text-xl">
          Log what you watch, explore the music you love and meet people who
          share your taste.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3 max-sm:mt-8 max-sm:gap-y-4">
          <Link
            className={cn(
              accent,
              "border-2 shadow-[3px_3px_0_var(--print-shadow)] min-h-12 max-[375px]:px-3 max-[375px]:text-sm text-base",
            )}
            href="/catalog"
          >
            Explore titles <ArrowUpRight size={20} aria-hidden />
          </Link>
          <HomeActions />
        </div>
      </div>
      <Cover />
    </section>
  );
}

const channels = [
  { name: "Movies", kind: "movie", Icon: Clapperboard },
  { name: "TV shows", kind: "tv", Icon: Tv },
  { name: "Artists", kind: "artist", Icon: Mic2 },
  { name: "Albums", kind: "release-group", Icon: Disc3 },
];
function IndexLinks() {
  return (
    <nav
      aria-label="Explore the catalogue"
      className="grid grid-cols-2 border-y-2 border-foreground sm:grid-cols-4"
    >
      {channels.map(({ name, kind, Icon }) => (
        <Link
          key={kind}
          href={"/catalog?kind=" + kind}
          className="group flex min-h-16 items-center gap-2 px-2 font-display text-base font-bold tracking-tight transition-colors hover:bg-primary/10 odd:border-r max-sm:nth-[-n+2]:border-b sm:min-h-20 sm:border-r sm:px-4 sm:text-xl sm:last:border-0 lg:gap-4 lg:px-6 lg:text-2xl"
        >
          <Icon
            aria-hidden
            className="size-5 shrink-0 text-foreground lg:size-7"
            strokeWidth={1.8}
          />
          {name}
          <ArrowUpRight
            aria-hidden
            className="ml-auto size-4 shrink-0 transition-transform motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5 sm:size-5"
          />
        </Link>
      ))}
    </nav>
  );
}
const features = [
  {
    title: "Keep a diary",
    text: "Log a first watch or a fifth. Add a private note, a rating or a review.",
    href: "/library?view=diary",
    Icon: NotebookPen,
  },
  {
    title: "Trace your taste",
    text: "Follow the genres and directors you return to, right back to the titles behind them.",
    href: "/taste",
    Icon: ScanEye,
  },
  {
    title: "Find your people",
    text: "Join conversations about films, shows and music. Find people with shared tastes.",
    href: "/feed/communities",
    Icon: UsersRound,
  },
];

function Contents() {
  return (
    <section
      aria-labelledby="contents"
      className="pt-9 pb-12 sm:pt-10 sm:pb-14"
    >
      <h2 id="contents" className={label + " py-5"}>
        Inside Nerdo
      </h2>
      {features.map(({ title, text, href, Icon }, i) => (
        <Link
          key={href}
          href={href}
          className="group grid grid-cols-[auto_1fr_auto] items-center gap-x-4 gap-y-2 border-t border-foreground/30 py-5 max-sm:gap-y-3 max-sm:py-6 @min-[43rem]:grid-cols-[auto_1fr_36%_auto] @min-[43rem]:gap-x-6 lg:py-6"
        >
          <span className="flex items-center gap-5 font-mono text-sm font-bold">
            0{i + 1}
            <Icon
              aria-hidden
              strokeWidth={1.6}
              className="hidden size-10 fill-primary @min-[56rem]:block"
            />
          </span>
          <h3 className="font-display text-2xl leading-tight font-bold tracking-[-0.055em] group-hover:underline @min-[35rem]:text-4xl @min-[56rem]:text-5xl">
            {title}
          </h3>
          <span className="col-span-2 col-start-2 leading-relaxed font-medium text-muted-foreground @min-[43rem]:col-span-1">
            {text}
          </span>
          <ArrowUpRight
            aria-hidden
            className="col-start-3 row-start-1 size-7 transition-transform motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5 @min-[43rem]:col-start-4 @min-[43rem]:size-9"
          />
        </Link>
      ))}
    </section>
  );
}

export default function Home() {
  return (
    <div className="@container -my-6 sm:-my-10">
      <Hero />
      <IndexLinks />
      <Contents />
      <section className="relative isolate overflow-hidden bg-primary text-ink px-4 py-10 sm:px-12 sm:py-14">
        <svg
          aria-hidden="true"
          viewBox="0 0 300 300"
          className="absolute top-1/2 -right-[10%] -z-10 hidden w-[48%] -translate-y-1/2 fill-ink @min-[35rem]:block"
        >
          <circle cx="150" cy="150" r="150" />
          {[142, 138, 123, 115, 97, 94, 83, 70].map((r) => (
            <circle
              key={r}
              cx="150"
              cy="150"
              r={r}
              className="fill-none stroke-paper/40"
              strokeWidth=".7"
            />
          ))}
          <circle cx="150" cy="150" r="54" className="fill-paper" />
          <circle cx="150" cy="150" r="8" />
        </svg>
        <h2 className="mb-6 max-w-[12ch] text-4xl @min-[35rem]:text-5xl @min-[56rem]:text-7xl">
          What did you watch last?
        </h2>
        <div className="flex flex-wrap items-center gap-4">
          <HomeActions closing />
        </div>
      </section>
    </div>
  );
}
