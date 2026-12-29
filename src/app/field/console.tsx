"use client";

import {
  AlertTriangle,
  ArrowRight,
  Bell,
  ShieldAlert,
  Camera,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  CloudOff,
  FileCheck2,
  History,
  ImagePlus,
  Minus,
  Plus,
  Send,
  Trophy,
  Users,
  Vote,
  Wifi,
  WifiOff,
  type LucideIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { InstallApp } from "@/components/install-app";
import { alertSound, PushToggle, useLiveStream } from "@/components/live";
import { anomalies, FIGURE_KEYS, FIGURE_LABELS, fmt, type Figures } from "@/lib/figures";
import { queuedPhotos, queuePhoto, removePhoto } from "@/lib/photo-outbox";
import { cn } from "@/lib/utils";
import { markAnnouncementsRead, replyAsAgent, submitConcern, submitPhoto, submitReport, type ConcernInput, type ReportInput } from "./actions";
import { ConcernForm, ContactList, InboxPanel, MyConcerns, QuickActions, UrgentOverlay, type ConcernItem, type Contact, type InboxItem } from "./messages";

type Unit = Figures & { isFinal: boolean; lastReportAt: string | null };
type Entry = Figures & { id: string; at: string; by: string; isFinal: boolean; note: string | null };
type PhotoItem = { id: string; kind: string; comment: string | null; at: string };

const OUTBOX = "fm_outbox";
const CONCERN_OUTBOX = "fm_concern_outbox";
const UPDATE_EVERY_MIN = 10;
// Pinned to Lagos so the server (UTC on Railway) and the phone print the same time.
const TIME_FMT = { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" } as const;
const time = (iso: string) => new Date(iso).toLocaleTimeString("en-NG", TIME_FMT);

function readOutbox<T = ReportInput>(key = OUTBOX): T[] {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "[]");
  } catch {
    return [];
  }
}
function writeOutbox<T = ReportInput>(items: T[], key = OUTBOX) {
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {}
}

const toNum = (s: string) => (s.trim() === "" ? null : Number(s));
const validNum = (n: number | null) => n == null || (Number.isInteger(n) && n >= 0 && n <= 100_000);

/** Current time, refreshed every 30 s (null until mounted, so render stays pure). */
function useNow() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const first = setTimeout(() => setNow(Date.now()), 0);
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, []);
  return now;
}

function useOnline() {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const first = setTimeout(() => setOnline(navigator.onLine), 0);
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      clearTimeout(first);
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);
  return online;
}

function ago(iso: string | null, now: number | null) {
  if (!iso) return "Nothing sent yet";
  if (now == null) return `Sent ${time(iso)}`;
  const min = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60_000));
  return min < 1 ? "Sent just now" : min < 60 ? `Sent ${min} min ago` : `Sent at ${time(iso)}`;
}

type Tab = "count" | "turnout" | "photo" | "final" | "history" | "inbox" | "concern";
type SendFn = (f: Partial<Figures>, extra?: { isFinal?: boolean; note?: string | null }) => Promise<boolean>;

type Props = { unit: Unit; history: Entry[]; photos: PhotoItem[]; inbox: InboxItem[]; concerns: ConcernItem[]; contacts: Contact[]; pushKey: string | null };

export function FieldConsole({ unit, history, photos, inbox, concerns, contacts, pushKey }: Props) {
  const router = useRouter();
  const now = useNow();
  const online = useOnline();
  const [acked, setAcked] = useState<string[]>([]);
  const [tab, setTab] = useState<Tab>(unit.registered == null ? "turnout" : unit.isFinal ? "photo" : "count");
  const [queued, setQueued] = useState({ reports: 0, photos: 0 });
  const [photoKind, setPhotoKind] = useState("GENERAL");
  const flushing = useRef(false);
  const panel = useRef<HTMLDivElement>(null);

  // Resend anything saved while the network was down, oldest first: the
  // figures, then the pictures.
  const flush = useCallback(async () => {
    if (flushing.current) return;
    flushing.current = true;
    let sent = 0;
    // Concerns first: they matter most when the network is bad.
    const concernsLeft = [...readOutbox<ConcernInput>(CONCERN_OUTBOX)];
    while (concernsLeft.length) {
      try {
        const res = await submitConcern(concernsLeft[0]);
        if (!res.ok) toast.error(`A saved concern could not be sent: ${res.error}`);
        concernsLeft.shift();
        sent++;
      } catch {
        break;
      }
    }
    writeOutbox(concernsLeft, CONCERN_OUTBOX);
    const left = [...readOutbox()];
    while (left.length) {
      try {
        const res = await submitReport(left[0]);
        if (!res.ok) toast.error(`A saved report could not be sent: ${res.error}`);
        left.shift();
        sent++;
      } catch {
        break; // still offline
      }
    }
    writeOutbox(left);
    let photosLeft = await queuedPhotos();
    if (!left.length) {
      for (const p of photosLeft) {
        try {
          const res = await submitPhoto(undefined, photoForm(p.blob, p.kind, p.comment, p.clientId, p.capturedAt));
          if (res?.error) toast.error(`A saved picture could not be sent: ${res.error}`);
          await removePhoto(p.clientId);
          sent++;
        } catch {
          break;
        }
      }
      photosLeft = await queuedPhotos();
    }
    setQueued({ reports: left.length + concernsLeft.length, photos: photosLeft.length });
    flushing.current = false;
    if (sent) {
      toast.success(`Back online: ${sent} saved item${sent > 1 ? "s" : ""} sent.`);
      router.refresh();
    }
  }, [router]);

  useEffect(() => {
    const first = setTimeout(flush, 0);
    window.addEventListener("online", flush);
    const t = setInterval(flush, 20_000);
    return () => {
      window.removeEventListener("online", flush);
      clearInterval(t);
      clearTimeout(first);
    };
  }, [flush]);

  const send: SendFn = async (figures, extra = {}) => {
    const input: ReportInput = { ...figures, ...extra, clientId: crypto.randomUUID(), capturedAt: new Date().toISOString() };
    try {
      const res = await submitReport(input);
      if (!res.ok) return toast.error(res.error), false;
      toast.success(extra.isFinal ? "Final result sent. Thank you!" : `Sent at ${time(input.capturedAt)}. The situation room can see it now.`);
      router.refresh();
      return true;
    } catch {
      const items = [...readOutbox(), input];
      writeOutbox(items);
      setQueued((q) => ({ ...q, reports: items.length }));
      toast.warning("No network. Saved on this phone. It will send by itself when network returns.");
      return true;
    }
  };

  async function savePhotoOffline(p: Parameters<typeof queuePhoto>[0]) {
    await queuePhoto(p);
    setQueued((q) => ({ ...q, photos: q.photos + 1 }));
  }

  function go(t: Tab, kind?: string) {
    if (kind) setPhotoKind(kind);
    setTab(t);
    requestAnimationFrame(() => panel.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  // Header bell and push notifications link to #inbox / #concern.
  useEffect(() => {
    const fromHash = () => {
      const h = location.hash.slice(1);
      if (h === "inbox" || h === "concern") {
        setTab(h);
        requestAnimationFrame(() => panel.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
        window.history.replaceState(null, "", location.pathname + location.search);
      }
    };
    const first = setTimeout(fromHash, 0);
    window.addEventListener("hashchange", fromHash);
    return () => {
      clearTimeout(first);
      window.removeEventListener("hashchange", fromHash);
    };
  }, []);

  // Live messages from the situation room.
  const live = useLiveStream(
    "field",
    (e) => {
      if (e.type === "announcement") {
        alertSound(e.priority === "URGENT");
        if (e.priority !== "URGENT") toast.info(e.title, { description: e.body, action: { label: "Open", onClick: () => go("inbox") } });
      } else if (e.type === "concern") {
        alertSound();
        toast.info(e.action === "message" ? "Situation room replied" : "Update on your concern", { description: e.body, action: { label: "Open", onClick: () => go("concern") } });
      }
      router.refresh();
    },
    () => router.refresh(),
  );

  const unread = inbox.filter((m) => !m.read);
  const urgent = unread.find((m) => m.urgent && !acked.includes(m.id));

  // Opening the inbox marks what is on screen as read.
  const unreadKey = unread.map((m) => m.id).join(",");
  useEffect(() => {
    if (tab !== "inbox" || !unreadKey) return;
    const t = setTimeout(() => markAnnouncementsRead(unreadKey.split(",")).then(() => router.refresh()).catch(() => {}), 1200);
    return () => clearTimeout(t);
  }, [tab, unreadKey, router]);

  async function ackUrgent(id: string) {
    setAcked((a) => [...a, id]);
    try {
      await markAnnouncementsRead([id]);
      router.refresh();
    } catch {}
  }

  async function sendConcern(c: { category: string; severity: string; body: string }) {
    const input = { ...c, clientId: crypto.randomUUID() } as ConcernInput;
    try {
      const res = await submitConcern(input);
      if (!res.ok) return toast.error(res.error), false;
      toast.success("Concern sent. The situation room has been alerted.");
      router.refresh();
    } catch {
      writeOutbox([...readOutbox<ConcernInput>(CONCERN_OUTBOX), input], CONCERN_OUTBOX);
      setQueued((q) => ({ ...q, reports: q.reports + 1 }));
      toast.warning("No network. Concern saved on this phone; it sends by itself when network returns. If it is urgent, call now.");
    }
    return true;
  }

  async function reply(id: string, body: string) {
    try {
      const res = await replyAsAgent(id, body);
      if (!res.ok) return toast.error(res.error ?? "Could not send"), false;
      router.refresh();
      return true;
    } catch {
      toast.error("No network. Try again when you have network.");
      return false;
    }
  }

  const hasSheet = photos.some((p) => p.kind === "RESULT_SHEET");
  const waiting = queued.reports + queued.photos;

  return (
    <div>
      {urgent && <UrgentOverlay item={urgent} onAck={() => ackUrgent(urgent.id)} />}
      <ResultHero unit={unit} now={now} online={online} live={live} />

      <div className="space-y-3 px-4 pt-3">
        {waiting > 0 && (
          <div className="flex items-center gap-3 rounded-2xl border border-warning/25 bg-warning-soft p-3 text-sm text-warning">
            <CloudOff className="size-5 shrink-0" />
            <p className="min-w-0 flex-1 font-medium">
              Saved on this phone, waiting for network:{" "}
              {[queued.reports && `${queued.reports} report${queued.reports > 1 ? "s" : ""}`, queued.photos && `${queued.photos} picture${queued.photos > 1 ? "s" : ""}`].filter(Boolean).join(" and ")}
            </p>
            <button onClick={flush} className="rounded-lg bg-warning px-3 py-1.5 text-xs font-bold text-white">Retry</button>
          </div>
        )}
        <NextStep unit={unit} now={now} hasSheet={hasSheet} go={go} />
        <QuickActions unread={unread.length} openConcerns={concerns.filter((c) => c.status !== "RESOLVED").length} go={go} />
        <PushToggle app="field" publicKey={pushKey} variant="card" />
        <InstallApp />
      </div>

      <div ref={panel} className="scroll-mt-2 px-4 pt-5 pb-[calc(5rem+env(safe-area-inset-bottom))]">
        {tab === "count" && <LiveCount key={`${unit.votesFor}-${unit.votesAgainst}`} unit={unit} send={send} />}
        {tab === "turnout" && <Turnout unit={unit} send={send} />}
        {tab === "photo" && <IReport kind={photoKind} setKind={setPhotoKind} photos={photos} saveOffline={savePhotoOffline} onSent={() => router.refresh()} />}
        {tab === "final" && <FinalResult unit={unit} send={send} goToSheet={() => go("photo", "RESULT_SHEET")} />}
        {tab === "history" && <HistoryList history={history} />}
        {tab === "inbox" && (
          <div className="space-y-3">
            <PanelTitle Icon={Bell} title="Messages" body="Instructions and updates from the situation room. New ones arrive instantly." />
            <InboxPanel items={inbox} />
          </div>
        )}
        {tab === "concern" && (
          <div className="space-y-4">
            <PanelTitle Icon={ShieldAlert} title="Raise a concern" body="Tell the situation room what is wrong at your unit. They can escalate it to the police, INEC or party lawyers." />
            <ConcernForm onSend={sendConcern} />
            <ContactList contacts={contacts} />
            <MyConcerns concerns={concerns} onReply={reply} />
          </div>
        )}
      </div>

      <TabBar tab={tab} setTab={(t) => go(t)} finalDone={unit.isFinal} />
    </div>
  );
}

/* ---------- Result at a glance ---------- */

function ResultHero({ unit, now, online, live }: { unit: Unit; now: number | null; online: boolean; live: "connecting" | "live" | "offline" }) {
  const f = unit.votesFor ?? 0, a = unit.votesAgainst ?? 0;
  const total = f + a;
  const share = total ? Math.round((f / total) * 1000) / 10 : null;
  const lead = f - a;
  const turnout = unit.registered && unit.accredited != null ? Math.round((unit.accredited / unit.registered) * 1000) / 10 : null;
  const status = unit.isFinal
    ? { label: "Final", cls: "bg-gold-500 text-brand-950", Icon: CheckCircle2 }
    : unit.lastReportAt
      ? { label: "Reporting", cls: "bg-for/15 text-for", Icon: Vote }
      : { label: "Not started", cls: "bg-muted text-muted-foreground", Icon: Clock };

  return (
    <section className="relative z-[1] -mt-6 px-4">
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2.5">
          <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold tracking-wide uppercase", status.cls)}>
            <status.Icon className="size-3.5" /> {status.label}
          </span>
          <span className="flex items-center gap-2 text-xs text-muted-foreground">
            {ago(unit.lastReportAt, now)}
            <span
              className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold", !online ? "bg-danger-soft text-danger" : live === "live" ? "bg-success-soft text-success" : "bg-warning-soft text-warning")}
              title={live === "live" ? "Connected: messages arrive instantly" : undefined}
            >
              {online ? <Wifi className="size-3" /> : <WifiOff className="size-3" />}
              {!online ? "Offline" : live === "live" ? "Live" : "Connecting"}
            </span>
          </span>
        </div>

        <div className="grid grid-cols-2 divide-x divide-border">
          <div className="p-4">
            <p className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-muted-foreground uppercase"><i className="size-2.5 rounded-sm bg-for" /> For Shanana</p>
            <p className={cn("mt-1 text-[42px] leading-none font-black tracking-tight tabular-nums", total ? "text-for" : "text-muted-foreground/40")}>{fmt(unit.votesFor ?? (total ? 0 : null))}</p>
          </div>
          <div className="p-4 text-right">
            <p className="flex items-center justify-end gap-1.5 text-[11px] font-bold tracking-wider text-muted-foreground uppercase">Against <i className="size-2.5 rounded-sm bg-against" /></p>
            <p className={cn("mt-1 text-[42px] leading-none font-black tracking-tight tabular-nums", total ? "text-against" : "text-muted-foreground/40")}>{fmt(unit.votesAgainst ?? (total ? 0 : null))}</p>
          </div>
        </div>

        <div className="px-4 pb-4">
          <div className="flex h-3 gap-[2px] overflow-hidden rounded-full bg-muted" role="img" aria-label={share != null ? `For ${share}%, against ${Math.round((100 - share) * 10) / 10}%` : "No count yet"}>
            {total > 0 && (
              <>
                <div className="rounded-l-full bg-for transition-[width] duration-700" style={{ width: `${(f / total) * 100}%` }} />
                <div className="flex-1 rounded-r-full bg-against" />
              </>
            )}
          </div>
          <div className="mt-3 flex items-center justify-between gap-2">
            {total ? (
              <span className={cn("inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-bold", lead > 0 ? "bg-success-soft text-success" : lead < 0 ? "bg-danger-soft text-danger" : "bg-muted text-foreground")}>
                {lead > 0 && <Trophy className="size-4" />}
                {lead > 0 ? `Leading by ${fmt(lead)}` : lead < 0 ? `Behind by ${fmt(-lead)}` : "Level"}
              </span>
            ) : (
              <span className="text-sm text-muted-foreground">No count sent yet</span>
            )}
            {share != null && <span className="text-sm text-muted-foreground"><b className="text-lg text-foreground tabular-nums">{share}%</b> for us</span>}
          </div>
        </div>

        <dl className="grid grid-cols-3 divide-x divide-border border-t border-border bg-muted/40">
          {([
            ["Registered", unit.registered, null],
            ["Accredited", unit.accredited, turnout != null ? `${turnout}% turnout` : null],
            ["Votes cast", unit.votesCast, unit.rejected != null ? `${fmt(unit.rejected)} rejected` : null],
          ] as const).map(([k, v, sub]) => (
            <div key={k} className="px-2 py-3 text-center">
              <dt className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">{k}</dt>
              <dd className="mt-0.5 text-lg font-bold tabular-nums">{fmt(v)}</dd>
              {sub && <dd className="text-[10px] text-muted-foreground">{sub}</dd>}
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

/* ---------- Guided next step ---------- */

function NextStep({ unit, now, hasSheet, go }: { unit: Unit; now: number | null; hasSheet: boolean; go: (t: Tab, kind?: string) => void }) {
  const counted = unit.votesFor != null || unit.votesAgainst != null;
  const steps = [
    { label: "Register", done: unit.registered != null },
    { label: "Accredited", done: unit.accredited != null },
    { label: "Count", done: counted },
    { label: "Final", done: unit.isFinal },
  ];
  const quietMin = unit.lastReportAt && now != null ? Math.round((now - new Date(unit.lastReportAt).getTime()) / 60_000) : 0;

  let s: { tone: "gold" | "green" | "warn"; Icon: LucideIcon; title: string; body: string; cta: string; to: Tab; kind?: string };
  if (unit.registered == null)
    s = { tone: "gold", Icon: ClipboardList, title: "Start here: registered voters", body: "Copy the number of registered voters from the INEC register pasted at your polling unit.", cta: "Enter registered voters", to: "turnout" };
  else if (unit.accredited == null)
    s = { tone: "gold", Icon: Users, title: "Next: accredited voters", body: "Send how many people BVAS has accredited so far. Update it as the number grows.", cta: "Enter accredited voters", to: "turnout" };
  else if (unit.isFinal && !hasSheet)
    s = { tone: "gold", Icon: Camera, title: "Last step: picture of the result sheet", body: "Take a clear, straight picture of the signed result sheet (EC8A).", cta: "Take the picture", to: "photo", kind: "RESULT_SHEET" };
  else if (unit.isFinal)
    s = { tone: "green", Icon: CheckCircle2, title: "All done. Well done!", body: "Your final result and result sheet are with the situation room. Send an I-Report if anything else happens.", cta: "Send an I-Report", to: "photo" };
  else if (!counted)
    s = { tone: "gold", Icon: Vote, title: "Next: send the first count", body: "When counting starts, send the votes for Shanana and against. Then update every 5–10 minutes.", cta: "Open live count", to: "count" };
  else if (quietMin >= UPDATE_EVERY_MIN)
    s = { tone: "warn", Icon: AlertTriangle, title: `Time for an update: ${quietMin} min since your last send`, body: "Send the total so far, even if nothing has changed.", cta: "Update the count", to: "count" };
  else
    s = { tone: "green", Icon: Vote, title: "Counting: keep it coming", body: "Send the running total every 5–10 minutes. When counting ends, send the final result.", cta: "Send final result", to: "final" };

  const tones = {
    gold: { box: "border-gold-500/50 bg-gold-100/70", chip: "bg-gold-500 text-brand-950", btn: "btn-primary" },
    green: { box: "border-for/25 bg-brand-50", chip: "bg-for text-white", btn: "btn-primary" },
    warn: { box: "border-warning/30 bg-warning-soft", chip: "bg-warning text-white", btn: "btn-gold" },
  }[s.tone];

  return (
    <section className={cn("rounded-2xl border p-4", tones.box)} aria-label="Your next step">
      <ol className="mb-3.5 grid grid-cols-4 gap-1.5" aria-label="Progress today">
        {steps.map((st, i) => (
          <li key={st.label}>
            <div className={cn("h-1.5 rounded-full", st.done ? "bg-for" : "bg-foreground/10")} />
            <p className={cn("mt-1.5 flex items-center gap-1 text-[10px] font-semibold", st.done ? "text-for" : "text-muted-foreground")}>
              {st.done ? <Check className="size-3" /> : <span className="tabular-nums">{i + 1}.</span>}
              {st.label}
            </p>
          </li>
        ))}
      </ol>
      <div className="flex gap-3">
        <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", tones.chip)}><s.Icon className="size-5" /></span>
        <div className="min-w-0">
          <p className="leading-snug font-bold text-foreground">{s.title}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">{s.body}</p>
        </div>
      </div>
      <button onClick={() => go(s.to, s.kind)} className={cn(tones.btn, "mt-3.5 w-full")}>
        {s.cta} <ArrowRight className="size-4" />
      </button>
    </section>
  );
}

/* ---------- Bottom navigation ---------- */

function TabBar({ tab, setTab, finalDone }: { tab: Tab; setTab: (t: Tab) => void; finalDone: boolean }) {
  const tabs: { id: Tab; label: string; Icon: LucideIcon }[] = [
    { id: "count", label: "Count", Icon: Vote },
    { id: "turnout", label: "Turnout", Icon: Users },
    { id: "photo", label: "I-Report", Icon: Camera },
    { id: "final", label: "Final", Icon: FileCheck2 },
    { id: "history", label: "History", Icon: History },
  ];
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-lg border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_-12px_rgb(15_23_42/0.15)] backdrop-blur" aria-label="Sections">
      <div className="grid grid-cols-5">
        {tabs.map(({ id, label, Icon }) => {
          const active = tab === id;
          return (
            <button key={id} onClick={() => setTab(id)} aria-current={active ? "page" : undefined} className={cn("relative flex flex-col items-center gap-1 pt-2.5 pb-2 text-[11px] font-semibold transition-colors", active ? "text-primary" : "text-muted-foreground")}>
              {active && <span className="absolute top-0 h-[3px] w-10 rounded-b-full bg-gold-500" />}
              <span className={cn("grid h-8 w-12 place-items-center rounded-full transition-colors", active && "bg-primary-soft")}>
                <Icon className="size-5" />
              </span>
              {label}
              {id === "final" && finalDone && <span className="absolute top-2 right-[22%] size-2 rounded-full bg-for ring-2 ring-card" />}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

/** Sticks just above the tab bar while its panel is on screen, so Send stays under the thumb. */
function SendBar({ children }: { children: React.ReactNode }) {
  return (
    <div className="sticky bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-20 -mx-4 bg-gradient-to-t from-background via-background/95 to-transparent px-4 pt-5 pb-2.5">
      {children}
    </div>
  );
}

// Disabled sends look settled rather than see-through over the content.
const SEND = "h-14 w-full rounded-2xl text-lg disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100 disabled:shadow-none";

function PanelTitle({ Icon, title, body }: { Icon: LucideIcon; title: string; body: React.ReactNode }) {
  return (
    <div className="mb-4 flex gap-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-gold-500"><Icon className="size-5" /></span>
      <div>
        <h2 className="text-lg leading-tight font-bold text-brand-900">{title}</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">{body}</p>
      </div>
    </div>
  );
}

/* ---------- Live count ---------- */

function Stepper({ label, value, onChange, tone, previous }: { label: string; value: string; onChange: (v: string) => void; tone: "for" | "against"; previous: number }) {
  const n = Number(value) || 0;
  const bump = (d: number) => onChange(String(Math.max(0, n + d)));
  const diff = n - previous;
  const t = tone === "for" ? { ring: "border-for/35", text: "text-for", soft: "bg-for/10 text-for", dot: "bg-for" } : { ring: "border-against/35", text: "text-against", soft: "bg-against/10 text-against", dot: "bg-against" };
  return (
    <div className={cn("card border-2 p-4", t.ring)}>
      <div className="flex items-center justify-between">
        <label className={cn("flex items-center gap-2 text-sm font-bold uppercase", t.text)}><i className={cn("size-2.5 rounded-sm", t.dot)} />{label}</label>
        {diff !== 0 && <span className={cn("rounded-full px-2 py-0.5 text-xs font-bold tabular-nums", diff > 0 ? t.soft : "bg-danger-soft text-danger")}>{diff > 0 ? "+" : "−"}{fmt(Math.abs(diff))} since last send</span>}
      </div>
      <div className="mt-3 flex items-center gap-2">
        <button type="button" onClick={() => bump(-1)} className="grid size-14 shrink-0 place-items-center rounded-2xl border-2 border-border bg-card text-foreground active:scale-95" aria-label={`${label} minus one`}>
          <Minus className="size-6" />
        </button>
        <input value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))} onFocus={(e) => e.target.select()} inputMode="numeric" className="h-16 w-full min-w-0 rounded-2xl border-2 border-input bg-card text-center text-4xl font-black tabular-nums text-foreground outline-none focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-ring/15" aria-label={label} />
        <button type="button" onClick={() => bump(1)} className={cn("grid size-14 shrink-0 place-items-center rounded-2xl text-white active:scale-95", tone === "for" ? "bg-for" : "bg-against")} aria-label={`${label} plus one`}>
          <Plus className="size-6" />
        </button>
      </div>
      <div className="mt-2.5 grid grid-cols-3 gap-2">
        {[5, 10, 50].map((d) => (
          <button key={d} type="button" onClick={() => bump(d)} className="rounded-xl bg-muted py-2.5 text-sm font-bold text-foreground active:scale-95">
            +{d}
          </button>
        ))}
      </div>
    </div>
  );
}

function LiveCount({ unit, send }: { unit: Unit; send: SendFn }) {
  const prevFor = unit.votesFor ?? 0, prevAgainst = unit.votesAgainst ?? 0;
  const [forV, setFor] = useState(String(prevFor));
  const [against, setAgainst] = useState(String(prevAgainst));
  const [busy, setBusy] = useState(false);
  const f = toNum(forV) ?? 0, a = toNum(against) ?? 0;
  const changed = f !== prevFor || a !== prevAgainst;
  const fresh = unit.votesFor == null && unit.votesAgainst == null;

  async function submit() {
    const drops = [f < prevFor && "For", a < prevAgainst && "Against"].filter(Boolean);
    if (drops.length && !confirm(`${drops.join(" and ")} is lower than what you sent before. Counts normally only go up. Send anyway?`)) return;
    setBusy(true);
    await send({ votesFor: f, votesAgainst: a });
    setBusy(false);
  }

  return (
    <div className="space-y-3">
      <PanelTitle Icon={Vote} title="Live count" body={<>Send the <b>total so far</b> every 5–10 minutes, not just the new votes.</>} />
      <Stepper label="For Shanana (APC)" value={forV} onChange={setFor} tone="for" previous={prevFor} />
      <Stepper label="Against (all others)" value={against} onChange={setAgainst} tone="against" previous={prevAgainst} />
      <SendBar>
        <button onClick={submit} disabled={busy} className={cn("btn-gold shadow-[0_10px_24px_-10px_rgb(241_196_15/0.9)]", SEND)}>
          <Send className="size-5" />
          {busy ? "Sending…" : changed || fresh ? `Send count · ${fmt(f)} vs ${fmt(a)}` : "No change · send again"}
        </button>
      </SendBar>
    </div>
  );
}

/* ---------- Turnout ---------- */

function NumberCard({ name, n, label, hint, current, value, onChange, Icon }: { name: string; n: number; label: string; hint: string; current: number | null; value: string; onChange: (v: string) => void; Icon: LucideIcon }) {
  return (
    <div className={cn("card p-4", current != null && "border-for/25")}>
      <div className="flex items-start gap-3">
        <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", current != null ? "bg-for text-white" : "bg-primary-soft text-primary")}>
          {current != null ? <Check className="size-4" /> : <Icon className="size-4" />}
        </span>
        <div className="min-w-0 flex-1">
          <label htmlFor={name} className="font-bold text-foreground">{n}. {label}</label>
          <p className="text-xs text-muted-foreground">{hint}</p>
        </div>
        {current != null && (
          <div className="text-right">
            <p className="text-[10px] font-semibold text-muted-foreground uppercase">Sent</p>
            <p className="font-bold tabular-nums">{fmt(current)}</p>
          </div>
        )}
      </div>
      <input id={name} value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))} inputMode="numeric" placeholder={current != null ? "New number (optional)" : "Enter number"} className="field-input mt-3 h-14 text-2xl" />
    </div>
  );
}

function Turnout({ unit, send }: { unit: Unit; send: SendFn }) {
  const [v, setV] = useState({ registered: "", accredited: "", votesCast: "" });
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof v) => (s: string) => setV((p) => ({ ...p, [k]: s }));
  const figures = { registered: toNum(v.registered), accredited: toNum(v.accredited), votesCast: toNum(v.votesCast) };
  const filled = Object.fromEntries(Object.entries(figures).filter(([, x]) => x != null));
  const merged = { ...unit, ...filled };
  const warn = anomalies(merged);
  const turnout = merged.registered && merged.accredited != null ? Math.round((merged.accredited / merged.registered) * 1000) / 10 : null;

  async function submit() {
    if (!Object.keys(filled).length) return;
    setBusy(true);
    if (await send(filled)) setV({ registered: "", accredited: "", votesCast: "" });
    setBusy(false);
  }

  return (
    <div className="space-y-3">
      <PanelTitle Icon={Users} title="Turnout" body="Fill in only what you have now. You can update any number later; the latest one counts." />
      <NumberCard name="registered" n={1} Icon={ClipboardList} label="Registered voters" hint="From the INEC register pasted at the unit." current={unit.registered} value={v.registered} onChange={set("registered")} />
      <NumberCard name="accredited" n={2} Icon={Users} label="Accredited voters" hint="Accredited on BVAS so far. Update as it grows." current={unit.accredited} value={v.accredited} onChange={set("accredited")} />
      <NumberCard name="votesCast" n={3} Icon={Vote} label="Total votes cast" hint="Everyone who has voted, all parties." current={unit.votesCast} value={v.votesCast} onChange={set("votesCast")} />
      {turnout != null && (
        <div className="card flex items-center gap-3 p-4">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-muted-foreground uppercase">Turnout</p>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-gold-500" style={{ width: `${Math.min(100, turnout)}%` }} /></div>
          </div>
          <p className="text-2xl font-black tabular-nums">{turnout}%</p>
        </div>
      )}
      {warn.length > 0 && <Warnings items={warn} />}
      <SendBar>
        <button onClick={submit} disabled={busy || !Object.keys(filled).length} className={cn("btn-gold", SEND)}>
          <Send className="size-5" /> {busy ? "Sending…" : Object.keys(filled).length ? `Send ${Object.keys(filled).length} number${Object.keys(filled).length > 1 ? "s" : ""}` : "Type a number to send"}
        </button>
      </SendBar>
    </div>
  );
}

function Warnings({ items }: { items: string[] }) {
  return (
    <div className="flex gap-3 rounded-2xl border border-warning/25 bg-warning-soft p-3.5 text-sm text-warning">
      <AlertTriangle className="mt-0.5 size-5 shrink-0" />
      <div>
        <p className="font-bold">Please double-check</p>
        <ul className="mt-0.5 ml-4 list-disc">{items.map((w) => <li key={w}>{w}</li>)}</ul>
        <p className="mt-1 text-xs">You can still send if these are the real numbers.</p>
      </div>
    </div>
  );
}

/* ---------- Final result ---------- */

function FinalResult({ unit, send, goToSheet }: { unit: Unit; send: SendFn; goToSheet: () => void }) {
  const init = Object.fromEntries(FIGURE_KEYS.map((k) => [k, unit[k] != null ? String(unit[k]) : ""])) as Record<keyof Figures, string>;
  const [v, setV] = useState(init);
  const [note, setNote] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const figures = Object.fromEntries(FIGURE_KEYS.map((k) => [k, toNum(v[k])])) as Figures;
  const warn = anomalies(figures);
  const missing = (["registered", "accredited", "votesCast", "votesFor", "votesAgainst"] as const).filter((k) => figures[k] == null);
  const invalid = FIGURE_KEYS.some((k) => !validNum(figures[k]));
  const sum = (figures.votesFor ?? 0) + (figures.votesAgainst ?? 0) + (figures.rejected ?? 0);
  const adds = figures.votesCast != null && figures.votesFor != null && figures.votesAgainst != null ? sum === figures.votesCast : null;

  async function submit() {
    setBusy(true);
    if (await send(figures, { isFinal: true, note: note.trim() || null })) setConfirmed(false);
    setBusy(false);
  }

  const groups: { title: string; keys: (keyof Figures)[] }[] = [
    { title: "Voters", keys: ["registered", "accredited"] },
    { title: "Votes", keys: ["votesFor", "votesAgainst", "rejected", "votesCast"] },
  ];

  return (
    <div className="space-y-3">
      <PanelTitle Icon={FileCheck2} title="Final result" body={<>When counting ends, copy the figures from the <b>official result sheet (EC8A)</b>.</>} />
      {unit.isFinal && (
        <div className="flex gap-3 rounded-2xl border border-for/25 bg-brand-50 p-3.5 text-sm text-brand-800">
          <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-for" />
          <p><b>Final result sent.</b> Send again only to correct a mistake.</p>
        </div>
      )}
      {groups.map((g) => (
        <div key={g.title} className="card divide-y divide-border">
          <p className="px-4 py-2.5 text-xs font-bold tracking-wider text-muted-foreground uppercase">{g.title}</p>
          {g.keys.map((k) => (
            <div key={k} className="flex items-center gap-3 px-4 py-2.5">
              <label htmlFor={`final-${k}`} className="min-w-0 flex-1 text-sm font-semibold">
                {k === "votesFor" && <i className="mr-1.5 inline-block size-2.5 rounded-sm bg-for" />}
                {k === "votesAgainst" && <i className="mr-1.5 inline-block size-2.5 rounded-sm bg-against" />}
                {FIGURE_LABELS[k]}
              </label>
              <input id={`final-${k}`} value={v[k]} onChange={(e) => setV((p) => ({ ...p, [k]: e.target.value.replace(/\D/g, "") }))} inputMode="numeric" placeholder="0" className="h-12 w-28 rounded-xl border-2 border-input bg-card px-3 text-right text-xl font-bold tabular-nums outline-none focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-ring/15" />
            </div>
          ))}
        </div>
      ))}
      {adds != null && (
        <div className={cn("flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold", adds ? "bg-success-soft text-success" : "bg-warning-soft text-warning")}>
          {adds ? <CheckCircle2 className="size-5" /> : <AlertTriangle className="size-5" />}
          For + against + rejected = {fmt(sum)} {adds ? "matches" : "does not match"} votes cast ({fmt(figures.votesCast)})
        </div>
      )}
      {warn.length > 0 && <Warnings items={warn} />}
      <div>
        <label className="label" htmlFor="final-note">Comment (optional)</label>
        <textarea id="final-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={2} placeholder="Anything the situation room should know" className="input" />
      </div>
      <label className="flex items-start gap-3 rounded-2xl border-2 border-border bg-card p-4 text-sm font-medium has-[:checked]:border-for has-[:checked]:bg-brand-50">
        <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-0.5 size-5 accent-[#0f8a4f]" />
        These numbers match the official result sheet signed at my polling unit.
      </label>
      {missing.length > 0 && <p className="text-center text-xs text-muted-foreground">Still to fill: {missing.map((k) => FIGURE_LABELS[k]).join(", ")}</p>}
      <button onClick={goToSheet} className="btn-ghost h-12 w-full rounded-2xl">
        <Camera className="size-5" /> Take picture of the result sheet
      </button>
      <SendBar>
        <button onClick={submit} disabled={busy || !confirmed || missing.length > 0 || invalid} className={cn("btn-primary", SEND)}>
          <FileCheck2 className="size-5" /> {busy ? "Sending…" : !confirmed && !missing.length ? "Tick the box to send" : "Send final result"}
        </button>
      </SendBar>
    </div>
  );
}

/* ---------- I-Report ---------- */

async function compress(file: File): Promise<Blob> {
  // Phone cameras make 3–8 MB files; ~1600px JPEG is plenty to read a result
  // sheet and sends in seconds on weak network.
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.75));
    return blob && blob.size < file.size ? blob : file;
  } catch {
    return file;
  }
}

function photoForm(blob: Blob, kind: string, comment: string, clientId: string, capturedAt: string) {
  const fd = new FormData();
  fd.set("photo", new File([blob], "photo.jpg", { type: blob.type || "image/jpeg" }));
  fd.set("kind", kind);
  fd.set("comment", comment);
  fd.set("clientId", clientId);
  fd.set("capturedAt", capturedAt);
  return fd;
}

const KINDS = [
  { id: "GENERAL", label: "Situation", hint: "Queues, materials, voting", Icon: ImagePlus },
  { id: "INCIDENT", label: "Incident", hint: "Violence, rigging, delays", Icon: AlertTriangle },
  { id: "RESULT_SHEET", label: "Result sheet", hint: "Signed EC8A", Icon: FileCheck2 },
] as const;

function IReport({
  kind,
  setKind,
  photos,
  saveOffline,
  onSent,
}: {
  kind: string;
  setKind: (k: string) => void;
  photos: PhotoItem[];
  saveOffline: (p: { clientId: string; capturedAt: string; kind: string; comment: string; blob: Blob }) => Promise<void>;
  onSent: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);

  function pick(f: File | null) {
    setFile(f);
    if (preview) URL.revokeObjectURL(preview);
    setPreview(f ? URL.createObjectURL(f) : null);
  }

  async function submit() {
    if (!file) return;
    setBusy(true);
    const blob = await compress(file);
    const item = { clientId: crypto.randomUUID(), capturedAt: new Date().toISOString(), kind, comment, blob };
    const done = () => {
      pick(null);
      setComment("");
    };
    try {
      const res = await submitPhoto(undefined, photoForm(blob, kind, comment, item.clientId, item.capturedAt));
      if (res?.error) toast.error(res.error);
      else {
        toast.success(res?.ok ?? "Sent");
        done();
        onSent();
      }
    } catch {
      try {
        await saveOffline(item);
        toast.warning("No network. Picture saved on this phone. It will send by itself when network returns.");
        done();
      } catch {
        toast.error("No network, and this phone could not save the picture. Press Send again when you have network.");
      }
    }
    setBusy(false);
  }

  return (
    <div className="space-y-3">
      <PanelTitle Icon={Camera} title="I-Report" body="Send a picture of what is happening with a short comment." />
      <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Kind of picture">
        {KINDS.map(({ id, label, hint, Icon }) => {
          const on = kind === id;
          return (
            <button key={id} type="button" role="radio" aria-checked={on} onClick={() => setKind(id)} className={cn("flex flex-col items-center gap-1 rounded-2xl border-2 px-1.5 py-3 text-center transition-colors", on ? (id === "INCIDENT" ? "border-against bg-danger-soft text-against" : "border-for bg-brand-50 text-brand-800") : "border-border bg-card text-muted-foreground")}>
              <Icon className="size-5" />
              <span className="text-sm font-bold">{label}</span>
              <span className="text-[10px] leading-tight opacity-80">{hint}</span>
            </button>
          );
        })}
      </div>
      <label className={cn("relative flex min-h-52 cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl border-2 border-dashed p-3 text-muted-foreground", preview ? "border-for/40 bg-card" : "border-input bg-card")}>
        {preview ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview} alt="Selected" className="max-h-80 rounded-xl object-contain" />
            <span className="absolute right-3 bottom-3 rounded-full bg-black/60 px-3 py-1 text-xs font-semibold text-white">Tap to retake</span>
          </>
        ) : (
          <>
            <span className="grid size-16 place-items-center rounded-full bg-primary text-gold-500"><Camera className="size-7" /></span>
            <span className="text-base font-bold text-foreground">Tap to take a picture</span>
            <span className="text-xs">or choose one from your gallery</span>
          </>
        )}
        <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => pick(e.target.files?.[0] ?? null)} />
      </label>
      <div>
        <label className="label" htmlFor="comment">Comment</label>
        <textarea id="comment" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1000} rows={3} placeholder="What is happening?" className="input" />
      </div>
      {photos.length > 0 && (
        <div>
          <p className="label">Your recent pictures</p>
          <div className="grid grid-cols-3 gap-2">
            {photos.map((p) => (
              <figure key={p.id} className="relative overflow-hidden rounded-xl">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/photos/${p.id}`} alt={p.comment ?? p.kind} className="aspect-square w-full object-cover" loading="lazy" />
                <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-1.5 pt-4 pb-1 text-[10px] font-semibold text-white">{time(p.at)}</figcaption>
              </figure>
            ))}
          </div>
        </div>
      )}
      <SendBar>
        <button onClick={submit} disabled={!file || busy} className={cn("btn-gold", SEND)}>
          <Send className="size-5" /> {busy ? "Sending picture…" : file ? "Send I-Report" : "Take a picture first"}
        </button>
      </SendBar>
    </div>
  );
}

/* ---------- History ---------- */

/** Running count over time: two series, so a legend plus end labels. */
function CountChart({ history }: { history: Entry[] }) {
  const pts = [...history]
    .reverse()
    .filter((h) => h.votesFor != null || h.votesAgainst != null)
    .reduce<{ t: number; f: number; a: number }[]>((acc, h) => {
      const last = acc[acc.length - 1];
      acc.push({ t: new Date(h.at).getTime(), f: h.votesFor ?? last?.f ?? 0, a: h.votesAgainst ?? last?.a ?? 0 });
      return acc;
    }, []);
  if (pts.length < 2) return null;
  const W = 320, H = 150, L = 6, R = 44, T = 10, B = 20;
  const t0 = pts[0].t, t1 = pts[pts.length - 1].t || t0 + 1;
  const max = Math.max(1, ...pts.map((p) => Math.max(p.f, p.a)));
  const x = (t: number) => L + ((t - t0) / Math.max(1, t1 - t0)) * (W - L - R);
  const y = (v: number) => T + (1 - v / max) * (H - T - B);
  const line = (k: "f" | "a") => pts.map((p, i) => `${i ? "L" : "M"}${x(p.t).toFixed(1)},${y(p[k]).toFixed(1)}`).join(" ");
  const end = pts[pts.length - 1];
  const hhmm = (t: number) => new Date(t).toLocaleTimeString("en-NG", TIME_FMT);
  return (
    <div className="card p-4">
      <div className="flex items-center justify-between">
        <p className="font-bold">Running count</p>
        <div className="flex gap-3 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5"><i className="h-0.5 w-3 rounded bg-for" /> For</span>
          <span className="flex items-center gap-1.5"><i className="h-0.5 w-3 rounded bg-against" /> Against</span>
        </div>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full" role="img" aria-label={`Running count: for ${end.f}, against ${end.a}`}>
        <line x1={L} x2={W - R} y1={H - B} y2={H - B} className="stroke-border" />
        <path d={line("a")} fill="none" strokeWidth="2" strokeLinejoin="round" className="stroke-against" />
        <path d={line("f")} fill="none" strokeWidth="2" strokeLinejoin="round" className="stroke-for" />
        {pts.map((p, i) => (
          <g key={i}>
            <circle cx={x(p.t)} cy={y(p.f)} r="4" className="fill-for stroke-card" strokeWidth="2"><title>{`${hhmm(p.t)} · for ${p.f}, against ${p.a}`}</title></circle>
            <circle cx={x(p.t)} cy={y(p.a)} r="4" className="fill-against stroke-card" strokeWidth="2"><title>{`${hhmm(p.t)} · for ${p.f}, against ${p.a}`}</title></circle>
          </g>
        ))}
        <text x={W - R + 8} y={y(end.f) + 4} className="fill-foreground text-[11px] font-bold">{end.f}</text>
        <text x={W - R + 8} y={y(end.a) + 4 + (Math.abs(y(end.f) - y(end.a)) < 12 ? 12 : 0)} className="fill-muted-foreground text-[11px] font-bold">{end.a}</text>
        <text x={L} y={H - 4} className="fill-muted-foreground text-[10px]">{hhmm(t0)}</text>
        <text x={W - R} y={H - 4} textAnchor="end" className="fill-muted-foreground text-[10px]">{hhmm(t1)}</text>
      </svg>
    </div>
  );
}

function HistoryList({ history }: { history: Entry[] }) {
  return (
    <div className="space-y-3">
      <PanelTitle Icon={History} title="History" body="Everything sent from your polling unit, newest first. Nothing is ever deleted." />
      <CountChart history={history} />
      {!history.length ? (
        <div className="card p-8 text-center text-muted-foreground">
          <Clock className="mx-auto size-8 opacity-50" />
          <p className="mt-2">Nothing sent yet.</p>
        </div>
      ) : (
        <ol className="relative ml-3 space-y-3 border-l-2 border-border pl-5">
          {history.map((h) => (
            <li key={h.id} className="relative">
              <span className={cn("absolute top-3 -left-[27px] size-3 rounded-full ring-4 ring-background", h.isFinal ? "bg-gold-500" : "bg-for")} />
              <div className="card p-3.5 text-sm">
                <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5 font-bold text-foreground">
                    {time(h.at)}
                    {h.isFinal && <span className="rounded-full bg-gold-500 px-1.5 py-0.5 text-[10px] text-brand-950">FINAL</span>}
                  </span>
                  <span className="truncate">{h.by}</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {FIGURE_KEYS.filter((k) => h[k] != null).map((k) => (
                    <span key={k} className={cn("rounded-lg px-2 py-1 text-xs", k === "votesFor" ? "bg-for/10 text-for" : k === "votesAgainst" ? "bg-against/10 text-against" : "bg-muted text-foreground")}>
                      {FIGURE_LABELS[k].replace(" (APC)", "").replace(" (all others)", "").replace("Votes for Shanana", "For").replace("Votes against", "Against")}: <b className="tabular-nums">{fmt(h[k])}</b>
                    </span>
                  ))}
                </div>
                {h.note && <p className="mt-2 text-muted-foreground italic">“{h.note}”</p>}
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
