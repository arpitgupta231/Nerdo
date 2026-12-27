import { cn } from "@/lib/utils";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowUpRight,
  Asterisk,
  Disc3,
  NotebookPen,
  ScanEye,
} from "lucide-react";
import { HomeActions } from "@/components/navigation";
import { accent } from "@/components/ui/editorial-styles";

const label = "text-xs font-extrabold uppercase tracking-[0.16em]";

function Cover() {
  return (
    <div className="relative mx-auto w-[88%] max-w-[26rem] rotate-3 border-2 bg-primary shadow-[6px_6px_0_var(--foreground)] md:w-[91%] md:max-w-none">
      <svg
        aria-hidden="true"
        viewBox="0 0 400 400"
        className="w-full fill-background"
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
        className="absolute -top-[2%] -left-[4%] w-[108%] max-w-none -rotate-6"
        unoptimized
        preload
      />
      <div
        aria-hidden="true"
        className="flex items-center justify-between border-t-2 bg-background px-3 py-1.5 font-mono text-[11px] font-bold tracking-widest sm:text-sm"
      >
        <span>NERDO RECORDS</span>
        <span className="mx-4 h-1 flex-1 border-y" />
        <span>SIDE A</span>
      </div>
    </div>
  );
}

function Hero() {
  return (
    <section
      aria-labelledby="cover-title"
      className="grid items-center gap-10 py-10 sm:py-14 md:grid-cols-[1.22fr_1fr] md:gap-6 lg:py-20"
    >
      <div>
        <div className={label + " mb-5 flex items-center gap-3"}>
          <Asterisk
            strokeWidth={3}
            aria-hidden
            className="size-7 rounded-full bg-primary"
          />
          Movies / TV / Music
        </div>
        <h1
          id="cover-title"
          className="text-[clamp(3.4rem,17vw,6.5rem)] leading-[0.94] tracking-[-0.08em] md:text-[clamp(4rem,8.6vw,7.25rem)]"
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
        <p className="mt-8 max-w-[27rem] text-lg leading-relaxed font-medium text-muted-foreground lg:text-xl">
          Discover movies, TV shows and music. Keep a private viewing diary and
          find the threads that connect your favourites.
        </p>
        <div className="mt-7 flex flex-wrap items-center gap-x-3 gap-y-3">
          <Link
            className={cn(
              accent,
              "border-2 shadow-[3px_3px_0_var(--foreground)] min-h-12 max-[375px]:px-3 max-[375px]:text-sm text-base",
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
    title: "Dig into an album",
    text: "Look up artist credits, release dates and track lists for individual editions.",
    href: "/catalog?kind=release-group",
    Icon: Disc3,
  },
];

function Contents() {
  return (
    <section aria-labelledby="contents" className="border-t-2 pb-12 sm:pb-20">
      <h2 id="contents" className={label + " py-5"}>
        Inside Nerdo
      </h2>
      {features.map(({ title, text, href, Icon }, i) => (
        <Link
          key={href}
          href={href}
          className="group grid grid-cols-[auto_1fr_auto] items-center gap-x-4 gap-y-2 border-t border-foreground/30 py-6 @min-[43rem]:grid-cols-[auto_1fr_36%_auto] @min-[43rem]:gap-x-6 lg:py-8"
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
            className="col-start-3 row-start-1 size-7 @min-[43rem]:col-start-4 @min-[43rem]:size-9"
          />
        </Link>
      ))}
    </section>
  );
}

export default function Home() {
  return (
    <div className="@container -my-8 border-t-2 sm:-my-12">
      <Hero />
      <Contents />
      <section className="relative isolate overflow-hidden bg-primary px-6 py-9 sm:px-12 sm:py-14">
        <svg
          aria-hidden="true"
          viewBox="0 0 300 300"
          className="absolute top-1/2 -right-[10%] -z-10 hidden w-[48%] -translate-y-1/2 fill-foreground @min-[35rem]:block"
        >
          <circle cx="150" cy="150" r="150" />
          {[142, 138, 123, 115, 97, 94, 83, 70].map((r) => (
            <circle
              key={r}
              cx="150"
              cy="150"
              r={r}
              className="fill-none stroke-background/40"
              strokeWidth=".7"
            />
          ))}
          <circle cx="150" cy="150" r="54" className="fill-background" />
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
