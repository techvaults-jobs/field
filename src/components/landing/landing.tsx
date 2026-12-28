import { Camera, CheckCircle2, ClipboardList, Clock, Mail, MapPin, Phone, ShieldCheck, Smartphone, UserPlus, Users, Vote, WifiOff } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { ApcFlag, ApcMark } from "@/components/apc-flag";
import { Brand } from "@/components/brand";
import { Countdown } from "@/components/countdown";
import { CREDITS, PhotoCredit } from "@/components/photo-credit";
import { buttonVariants } from "@/components/ui/button";
import { prisma } from "@/lib/db";
import { cn } from "@/lib/utils";
import communityMeeting from "../../../public/images/community-meeting.webp";
import diasporaTeam from "../../../public/images/diaspora-team.webp";
import inecRegister from "../../../public/images/inec-register-check.webp";
import mace from "../../../public/images/house-of-reps-mace.webp";
import seal from "../../../public/images/house-of-reps-seal.webp";
import market from "../../../public/images/oshodi-market.webp";
import portrait from "../../../public/images/shanana-portrait.webp";
import standing from "../../../public/images/shanana-standing.webp";
import supporters from "../../../public/images/supporters-cap.webp";

async function loadStats() {
  const [units, agents, wards] = await Promise.all([
    prisma.pollingUnit.count(),
    prisma.agent.count({ where: { status: "ACTIVE" } }),
    prisma.ward.findMany({
      orderBy: { code: "asc" },
      select: {
        code: true,
        name: true,
        _count: { select: { pollingUnits: true } },
        pollingUnits: { where: { agents: { none: { status: "ACTIVE" } } }, select: { id: true } },
      },
    }),
  ]);
  const open = wards.reduce((n, w) => n + w.pollingUnits.length, 0);
  return {
    units,
    agents,
    open,
    covered: units - open,
    wards: wards.map((w) => ({ code: w.code, name: w.name, total: w._count.pollingUnits, open: w.pollingUnits.length })),
  };
}

const REPORTS = [
  { icon: ClipboardList, title: "Registered voters", body: "Copy the total from the INEC register pasted at your unit when you arrive." },
  { icon: Users, title: "Accredited voters", body: "How many people BVAS has accredited, updated as the morning goes on." },
  { icon: Vote, title: "Live count", body: "Votes for Shanana and against, every 5–10 minutes. The latest number counts." },
  { icon: CheckCircle2, title: "Total votes cast", body: "Everyone who has actually voted at your unit, all parties together." },
  { icon: Camera, title: "I-Report", body: "A picture and a short comment: queues, materials, incidents, anything we must see." },
  { icon: ShieldCheck, title: "Final result", body: "The figures from the signed EC8A result sheet, with a clear picture of it." },
];

const DAY = [
  { time: "7:30am", title: "Arrive and set up", body: "Sign in on your phone. Send the registered voters figure from the INEC poster." },
  { time: "8:30am", title: "Accreditation & voting", body: "Send accredited numbers and the running count for and against, every 5–10 minutes." },
  { time: "All day", title: "I-Report", body: "Anything unusual? Take a picture, add a comment, send. The back office sees it at once." },
  { time: "After count", title: "Final result", body: "Copy the EC8A figures, confirm, and send a picture of the signed sheet." },
];

/**
 * Public front door of field.honshanana.com: introduces the tool in the
 * campaign's own look, sends agents to sign in and recruits volunteers for
 * units that still have no agent. Not indexed (see robots + headers).
 */
export async function Landing({ base, monitorHref }: { base: string; monitorHref?: string }) {
  const s = await loadStats();
  const coverage = s.units ? Math.round((s.covered / s.units) * 100) : 0;

  return (
    <div className="bg-background">
      {/* Utility bar, as on the campaign site */}
      <div className="hidden bg-brand-950 text-xs text-white/75 sm:block">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-2">
          <span className="font-medium tracking-wide">Oshodi–Isolo Federal Constituency I · Lagos State</span>
          <div className="flex items-center gap-5">
            <a href="mailto:info@shanana2027.ng" className="inline-flex items-center gap-1.5 hover:text-white"><Mail className="size-3.5" /> info@shanana2027.ng</a>
            <a href="tel:+2348023413466" className="inline-flex items-center gap-1.5 hover:text-white"><Phone className="size-3.5" /> +234 802 341 3466</a>
            <a href="https://honshanana.com" className="font-semibold text-gold-300 hover:text-gold-500">honshanana.com ↗</a>
          </div>
        </div>
      </div>

      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-brand-900/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Brand />
          <nav className="hidden items-center gap-7 text-sm font-medium text-white/80 lg:flex">
            <a href="#report" className="hover:text-white">What you report</a>
            <a href="#election-day" className="hover:text-white">Election day</a>
            <a href="#volunteer" className="hover:text-white">Volunteer</a>
            {monitorHref && <a href={monitorHref} className="hover:text-white">Back office</a>}
          </nav>
          <div className="flex items-center gap-2">
            <Link href={`${base}/join`} className={cn(buttonVariants({ variant: "outline-light", size: "sm" }), "hidden sm:inline-flex")}>Become an agent</Link>
            <Link href={`${base}/login`} className={buttonVariants({ variant: "brand", size: "sm" })}>Agent sign in</Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative isolate overflow-hidden bg-brand-900 text-white">
        <Image src={communityMeeting} alt="" fill priority sizes="100vw" className="-z-20 object-cover opacity-20" placeholder="blur" />
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,rgb(241_196_15/0.18),transparent_55%),linear-gradient(180deg,rgb(6_40_27/0.7),#06281b)]" />
        <div className="mx-auto grid max-w-7xl gap-10 px-4 pt-12 pb-16 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:pt-16 lg:pb-24">
          <div className="motion-rise">
            <div className="inline-flex items-center gap-2.5 rounded-full border border-white/15 bg-white/10 py-1 pr-4 pl-1 text-xs font-semibold backdrop-blur">
              <ApcMark size={26} className="rounded-full" />
              All Progressives Congress (APC) · House of Representatives
            </div>
            <h1 className="mt-6 text-4xl leading-[1.05] font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
              Protect every vote.
              <br />
              <span className="text-gold-500">Report from your unit.</span>
            </h1>
            <p className="mt-3 font-script text-4xl text-gold-300 sm:text-5xl">Shanana!</p>
            <p className="mt-4 max-w-xl text-lg text-white/80">
              The election-day reporting line for Ayedun Taiwo&apos;s polling unit agents across Oshodi–Isolo Federal Constituency I. Live counts, pictures and the
              final result, from every unit to the situation room.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href={`${base}/login`} className={buttonVariants({ variant: "brand", size: "xl" })}>
                <Smartphone className="size-5" /> Agent sign in
              </Link>
              <Link href={`${base}/join`} className={buttonVariants({ variant: "outline-light", size: "xl" })}>
                <UserPlus className="size-5" /> Volunteer as agent
              </Link>
            </div>
            <Countdown className="mt-10 max-w-md" />
          </div>

          <div className="relative mx-auto w-full max-w-md lg:max-w-none">
            <ApcFlag width={110} className="absolute -top-3 left-0 z-20 sm:hidden" />
            <ApcFlag width={170} className="absolute -top-2 -left-2 z-20 hidden sm:flex lg:-left-10" />
            <div className="relative ml-auto aspect-[4/5] w-[85%] overflow-hidden rounded-[2rem] border-4 border-gold-500/80 shadow-2xl shadow-black/40">
              <Image src={portrait} alt="Hon. Ayedun Taiwo (Shanana)" fill sizes="(min-width: 1024px) 480px, 85vw" className="object-cover" placeholder="blur" priority />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-brand-950/95 via-brand-950/60 to-transparent p-5 pt-16 pb-12 sm:pb-10">
                <p className="text-xs font-semibold tracking-[0.2em] text-gold-300 uppercase">Candidate for</p>
                <p className="text-xl font-bold">House of Representatives</p>
                <p className="text-sm text-white/75">Oshodi–Isolo Federal Constituency I · Lagos</p>
              </div>
            </div>
            <div className="absolute -bottom-5 left-0 z-10 flex items-center gap-3 rounded-2xl bg-white p-3 pr-5 text-brand-900 shadow-xl sm:left-4">
              <div className="grid size-12 place-items-center rounded-xl bg-primary-soft"><MapPin className="size-6 text-primary" /></div>
              <div>
                <p className="text-2xl leading-none font-extrabold tabular-nums">{s.covered}<span className="text-base text-muted-foreground">/{s.units}</span></p>
                <p className="text-xs font-medium text-muted-foreground">polling units with an agent</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Live stats */}
      <section className="relative z-10 mx-auto -mt-8 max-w-6xl px-4 sm:px-6">
        <div className="card grid grid-cols-2 divide-border overflow-hidden md:grid-cols-4 md:divide-x">
          {[
            [String(s.wards.length), "Wards"],
            [s.units.toLocaleString("en-NG"), "Polling units"],
            [s.agents.toLocaleString("en-NG"), "Agents on board"],
            [`${coverage}%`, "Units covered"],
          ].map(([v, l]) => (
            <div key={l} className="p-5 text-center">
              <p className="text-3xl font-extrabold text-brand-800 tabular-nums">{v}</p>
              <p className="mt-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase">{l}</p>
            </div>
          ))}
        </div>
      </section>

      {/* What you report */}
      <section id="report" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-bold tracking-[0.2em] text-gold-500 uppercase">From your polling unit</p>
          <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-brand-900 sm:text-4xl">Six things the situation room needs from you</h2>
          <p className="mt-3 text-muted-foreground">Big buttons, works on any smartphone, and keeps your reports safe when the network drops.</p>
        </div>
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {REPORTS.map(({ icon: Icon, title, body }, i) => (
            <div key={title} className="card group p-6 transition-shadow hover:shadow-[0_18px_40px_-20px_rgb(0_56_36/0.35)]">
              <div className="flex items-center gap-3">
                <span className="grid size-11 place-items-center rounded-xl bg-primary text-gold-500 transition-transform group-hover:scale-105"><Icon className="size-5" /></span>
                <span className="text-sm font-bold text-muted-foreground tabular-nums">0{i + 1}</span>
              </div>
              <h3 className="mt-4 text-lg font-bold text-brand-900">{title}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{body}</p>
            </div>
          ))}
        </div>
        <div className="mt-6 flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <WifiOff className="size-4 text-primary" /> No network? Reports and pictures wait on your phone and send themselves when signal returns.
        </div>
      </section>

      {/* Election day timeline with photo */}
      <section id="election-day" className="scroll-mt-20 bg-brand-900 text-white">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2">
          <div className="relative">
            <div className="grid grid-cols-5 gap-3">
              <div className="relative col-span-3 aspect-[3/4] overflow-hidden rounded-3xl">
                <Image src={standing} alt="Hon. Shanana" fill sizes="(min-width:1024px) 360px, 60vw" className="object-cover" placeholder="blur" />
              </div>
              <div className="col-span-2 flex flex-col gap-3">
                <figure className="relative flex-1 overflow-hidden rounded-3xl">
                  <Image src={inecRegister} alt="Voters checking their names on the INEC register pasted at a polling unit, 2023" fill sizes="240px" className="object-cover" placeholder="blur" />
                  <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-3 pt-8">
                    <p className="text-xs font-semibold text-white">Step 1: the INEC register at the unit</p>
                    <PhotoCredit {...CREDITS.inecRegister} className="mt-1" />
                  </figcaption>
                </figure>
                <div className="rounded-3xl bg-gold-500 p-5 text-brand-950">
                  <p className="text-4xl font-black">16</p>
                  <p className="text-sm font-bold uppercase">January 2027</p>
                </div>
              </div>
            </div>
          </div>
          <div>
            <p className="text-sm font-bold tracking-[0.2em] text-gold-300 uppercase">Your day as an agent</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">From the first voter to the signed result sheet</h2>
            <ol className="mt-8 space-y-6 border-l-2 border-gold-500/40 pl-6">
              {DAY.map((d) => (
                <li key={d.title} className="relative">
                  <span className="absolute top-1 -left-[33px] grid size-4 place-items-center rounded-full bg-gold-500 ring-4 ring-brand-900" />
                  <p className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wider text-gold-300 uppercase"><Clock className="size-3.5" /> {d.time}</p>
                  <p className="mt-1 text-lg font-bold">{d.title}</p>
                  <p className="text-sm text-white/75">{d.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* Movement gallery + quote */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <div className="grid gap-4 md:grid-cols-3">
          <div className="relative aspect-[4/3] overflow-hidden rounded-3xl md:col-span-2 md:aspect-auto md:row-span-2">
            <Image src={communityMeeting} alt="Community meeting in Oshodi–Isolo" fill sizes="(min-width:768px) 66vw, 100vw" className="object-cover" placeholder="blur" />
            <div className="absolute inset-0 bg-gradient-to-t from-brand-950/90 via-brand-950/20 to-transparent" />
            <blockquote className="absolute inset-x-0 bottom-0 p-6 text-white sm:p-10">
              <p className="text-2xl leading-snug font-bold sm:text-4xl">
                “This is not just my journey.
                <br />
                This is <span className="text-gold-500">our movement.</span>”
              </p>
              <footer className="mt-3 font-script text-3xl text-gold-300">— Shanana</footer>
            </blockquote>
          </div>
          <div className="relative aspect-[4/3] overflow-hidden rounded-3xl">
            <Image src={supporters} alt="Supporters with campaign caps" fill sizes="(min-width:768px) 33vw, 100vw" className="object-cover" placeholder="blur" />
          </div>
          <div className="relative aspect-[4/3] overflow-hidden rounded-3xl">
            <Image src={diasporaTeam} alt="Campaign team" fill sizes="(min-width:768px) 33vw, 100vw" className="object-cover" placeholder="blur" />
          </div>
        </div>
      </section>

      {/* Volunteer band */}
      <section id="volunteer" className="relative isolate scroll-mt-20 overflow-hidden">
        <Image src={market} alt="" fill sizes="100vw" className="-z-20 object-cover" placeholder="blur" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-brand-950/95 via-brand-900/90 to-brand-900/70" />
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-20 text-white sm:px-6 lg:grid-cols-2">
          <div>
            <p className="text-sm font-bold tracking-[0.2em] text-gold-300 uppercase">Be part of the change</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-5xl">
              {s.open} polling units still need an agent.
            </h2>
            <p className="mt-4 max-w-lg text-lg text-white/80">
              Your voice matters. Your vote matters. Stand for Shanana at the unit where you vote, watch the count, and send the result straight to the campaign.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href={`${base}/join`} className={buttonVariants({ variant: "brand", size: "xl" })}>
                <UserPlus className="size-5" /> Volunteer as agent
              </Link>
              <a href="https://honshanana.com/get-involved/" className={buttonVariants({ variant: "outline-light", size: "xl" })}>Other ways to help</a>
            </div>
          </div>
          <div className="card bg-white/95 p-5 text-foreground">
            <p className="font-semibold text-brand-900">Units needing an agent, by ward</p>
            <ul className="mt-4 space-y-3.5">
              {s.wards.map((w) => {
                const pct = w.total ? Math.round(((w.total - w.open) / w.total) * 100) : 0;
                return (
                  <li key={w.code}>
                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="font-medium">{w.code} · {w.name}</span>
                      <span className="text-muted-foreground tabular-nums"><b className="text-foreground">{w.open}</b> of {w.total} open</span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted" title={`${pct}% covered`}>
                      <div className="h-full rounded-full bg-for" style={{ width: `${pct}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </section>

      {/* Footer, after the campaign site */}
      <footer className="bg-brand-950 text-white/75">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <Brand />
            <p className="mt-4 max-w-sm text-sm">A movement of hope, hard work and homegrown leadership for Oshodi–Isolo Federal Constituency I.</p>
            <div className="mt-6 flex items-center gap-4">
              <Image src={seal} alt="House of Representatives seal" width={64} height={64} />
              <Image src={mace} alt="" width={34} height={44} />
              <div className="text-xs leading-tight">
                <p className="font-bold tracking-wider text-white">HOUSE OF REPRESENTATIVES</p>
                <p>Federal Republic of Nigeria</p>
              </div>
            </div>
          </div>
          <div>
            <p className="text-sm font-bold tracking-wider text-gold-300 uppercase">Agents</p>
            <ul className="mt-4 space-y-2 text-sm">
              <li><Link href={`${base}/login`} className="hover:text-white">Agent sign in</Link></li>
              <li><Link href={`${base}/join`} className="hover:text-white">Become an agent</Link></li>
              <li><a href="https://honshanana.com/election-collation/" className="hover:text-white">2023 results by unit</a></li>
              {monitorHref && <li><a href={monitorHref} className="hover:text-white">Back office</a></li>}
            </ul>
          </div>
          <div>
            <p className="text-sm font-bold tracking-wider text-gold-300 uppercase">Contact</p>
            <ul className="mt-4 space-y-2 text-sm">
              <li className="flex gap-2"><MapPin className="mt-0.5 size-4 shrink-0" /> 11, Oremeji Street, Oshodi, Lagos</li>
              <li className="flex gap-2"><Phone className="mt-0.5 size-4 shrink-0" /> +234 802 341 3466</li>
              <li className="flex gap-2"><Mail className="mt-0.5 size-4 shrink-0" /> info@shanana2027.ng</li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-5 text-xs sm:px-6">
            <p>© 2026 Shanana Campaign. Private election-day tool, not listed on search engines.</p>
            <p>Digital partner: Techvaults</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
