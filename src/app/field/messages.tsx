"use client";

import {
  AlertOctagon,
  Ban,
  Bell,
  CheckCheck,
  ChevronRight,
  Cpu,
  Hand,
  Megaphone,
  MessageSquare,
  PackageX,
  Phone,
  Send,
  ShieldAlert,
  UserX,
  Banknote,
  HelpCircle,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export type InboxItem = { id: string; title: string; body: string; urgent: boolean; at: string; read: boolean; from: string };
export type ConcernItem = {
  id: string;
  category: string;
  severity: string;
  status: string;
  body: string;
  at: string;
  escalatedTo: string | null;
  messages: { id: string; body: string; at: string; mine: boolean; isEvent: boolean; by: string }[];
};
export type Contact = { id: string; name: string; kind: string; phone: string; note: string | null };

const when = (iso: string) => new Date(iso).toLocaleTimeString("en-NG", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" });

export const CATEGORIES: { id: string; label: string; Icon: LucideIcon }[] = [
  { id: "VIOLENCE", label: "Violence or attack", Icon: AlertOctagon },
  { id: "BALLOT_SNATCHING", label: "Ballot snatching", Icon: Ban },
  { id: "VOTE_BUYING", label: "Vote buying", Icon: Banknote },
  { id: "INTIMIDATION", label: "Intimidation", Icon: Hand },
  { id: "BVAS_FAILURE", label: "BVAS not working", Icon: Cpu },
  { id: "MATERIALS", label: "Materials missing", Icon: PackageX },
  { id: "OFFICIALS_ABSENT", label: "Officials absent", Icon: UserX },
  { id: "OTHER", label: "Something else", Icon: HelpCircle },
];
const CAT_LABEL = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.label]));

const SEVERITIES = [
  { id: "LOW", label: "Low", hint: "Can wait", cls: "border-border text-foreground", on: "border-foreground bg-muted" },
  { id: "MEDIUM", label: "Medium", hint: "Needs attention", cls: "border-border text-warning", on: "border-warning bg-warning-soft" },
  { id: "HIGH", label: "High", hint: "Act quickly", cls: "border-border text-against", on: "border-against bg-danger-soft" },
  { id: "CRITICAL", label: "Danger now", hint: "Lives or ballots", cls: "border-border text-danger", on: "border-danger bg-danger text-white" },
];

const STATUS: Record<string, { label: string; cls: string }> = {
  OPEN: { label: "Sent · waiting", cls: "bg-muted text-muted-foreground" },
  ACKNOWLEDGED: { label: "Seen by situation room", cls: "bg-primary-soft text-primary" },
  ESCALATED: { label: "Escalated", cls: "bg-gold-100 text-brand-900" },
  RESOLVED: { label: "Resolved", cls: "bg-success-soft text-success" },
};

/** Two big tiles under the next step: messages and raising a concern. */
export function QuickActions({ unread, openConcerns, go }: { unread: number; openConcerns: number; go: (t: "inbox" | "concern") => void }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <button onClick={() => go("inbox")} className="card relative flex items-center gap-3 p-3.5 text-left active:scale-[0.98]">
        <span className="relative grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-gold-500">
          <Bell className="size-5" />
          {unread > 0 && <span className="absolute -top-1.5 -right-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-gold-500 px-1 text-[11px] font-black text-brand-950 ring-2 ring-card">{unread}</span>}
        </span>
        <span className="min-w-0">
          <span className="block text-sm font-bold">Messages</span>
          <span className="block text-xs text-muted-foreground">{unread ? `${unread} new` : "From situation room"}</span>
        </span>
      </button>
      <button onClick={() => go("concern")} className="relative flex items-center gap-3 rounded-2xl bg-danger p-3.5 text-left text-white shadow-[0_10px_24px_-12px_rgb(190_30_45/0.8)] active:scale-[0.98]">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/15"><ShieldAlert className="size-5" /></span>
        <span className="min-w-0">
          <span className="block text-sm font-bold">Raise a concern</span>
          <span className="block text-xs text-white/80">{openConcerns ? `${openConcerns} open` : "Trouble at your unit"}</span>
        </span>
      </button>
    </div>
  );
}

/** An unread urgent message covers the screen until the agent taps "Got it". */
export function UrgentOverlay({ item, onAck }: { item: InboxItem; onAck: () => void }) {
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => btn.current?.focus(), [item.id]);
  return (
    <div className="fixed inset-0 z-50 grid place-items-end bg-brand-950/70 p-3 backdrop-blur-sm sm:place-items-center" role="alertdialog" aria-modal="true" aria-labelledby="urgent-title">
      <div className="motion-page w-full max-w-lg overflow-hidden rounded-3xl bg-card shadow-2xl">
        <div className="flex items-center gap-2 bg-danger px-5 py-3 text-sm font-bold tracking-wide text-white uppercase">
          <Megaphone className="size-4" /> Urgent · from {item.from}
          <span className="ml-auto font-semibold normal-case opacity-80">{when(item.at)}</span>
        </div>
        <div className="p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
          <h2 id="urgent-title" className="text-xl leading-snug font-extrabold text-brand-900">{item.title}</h2>
          <p className="mt-2 whitespace-pre-line text-foreground">{item.body}</p>
          <button ref={btn} onClick={onAck} className="btn-primary mt-5 h-14 w-full rounded-2xl text-lg">
            <CheckCheck className="size-5" /> Got it
          </button>
        </div>
      </div>
    </div>
  );
}

export function InboxPanel({ items }: { items: InboxItem[] }) {
  if (!items.length)
    return (
      <div className="card p-8 text-center text-muted-foreground">
        <MessageSquare className="mx-auto size-8 opacity-50" />
        <p className="mt-2">No messages yet. Messages from the situation room appear here instantly.</p>
      </div>
    );
  return (
    <ul className="space-y-2.5">
      {items.map((m) => (
        <li key={m.id} className={cn("card relative overflow-hidden p-4", !m.read && "border-primary/30", m.urgent && "border-danger/30")}>
          {!m.read && <span className={cn("absolute inset-y-0 left-0 w-1", m.urgent ? "bg-danger" : "bg-gold-500")} />}
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            {m.urgent ? <span className="rounded-full bg-danger px-2 py-0.5 text-[10px] font-bold text-white uppercase">Urgent</span> : <Megaphone className="size-3.5" />}
            <span className="truncate">{m.from}</span>
            <span className="ml-auto shrink-0">{when(m.at)}</span>
          </div>
          <p className={cn("mt-1.5 leading-snug", m.read ? "font-semibold" : "font-extrabold")}>{m.title}</p>
          <p className="mt-1 text-sm whitespace-pre-line text-muted-foreground">{m.body}</p>
        </li>
      ))}
    </ul>
  );
}

export function ContactList({ contacts }: { contacts: Contact[] }) {
  const all = [{ id: "112", name: "Emergency (Police, Fire, Ambulance)", kind: "POLICE", phone: "112", note: "Free from any network" }, ...contacts];
  return (
    <div className="card divide-y divide-border">
      <p className="px-4 py-2.5 text-xs font-bold tracking-wider text-muted-foreground uppercase">Emergency contacts</p>
      {all.map((c) => (
        <a key={c.id} href={`tel:${c.phone.replace(/\s/g, "")}`} className="flex items-center gap-3 px-4 py-3 active:bg-muted">
          <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", c.kind === "POLICE" ? "bg-danger-soft text-danger" : "bg-primary-soft text-primary")}><Phone className="size-4" /></span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold">{c.name}</span>
            <span className="block truncate text-xs text-muted-foreground">{c.note || c.phone}</span>
          </span>
          <span className="rounded-lg bg-for px-3 py-1.5 text-xs font-bold text-white">Call</span>
        </a>
      ))}
    </div>
  );
}

export function ConcernForm({ onSend }: { onSend: (c: { category: string; severity: string; body: string }) => Promise<boolean> }) {
  const [category, setCategory] = useState<string | null>(null);
  const [severity, setSeverity] = useState("MEDIUM");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const ready = category && body.trim().length >= 3;

  async function submit() {
    if (!ready) return;
    setBusy(true);
    if (await onSend({ category: category!, severity, body: body.trim() })) {
      setCategory(null);
      setSeverity("MEDIUM");
      setBody("");
    }
    setBusy(false);
  }

  return (
    <div className="card space-y-4 p-4">
      <div>
        <p className="label">1. What is happening?</p>
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="What is happening">
          {CATEGORIES.map(({ id, label, Icon }) => (
            <button key={id} type="button" role="radio" aria-checked={category === id} onClick={() => setCategory(id)} className={cn("flex items-center gap-2 rounded-xl border-2 px-3 py-2.5 text-left text-sm font-semibold transition-colors", category === id ? "border-danger bg-danger-soft text-danger" : "border-border bg-card text-foreground")}>
              <Icon className="size-4 shrink-0" /> {label}
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="label">2. How serious?</p>
        <div className="grid grid-cols-4 gap-1.5" role="radiogroup" aria-label="How serious">
          {SEVERITIES.map((s) => (
            <button key={s.id} type="button" role="radio" aria-checked={severity === s.id} onClick={() => setSeverity(s.id)} className={cn("rounded-xl border-2 px-1 py-2 text-center transition-colors", severity === s.id ? s.on : s.cls)}>
              <span className="block text-xs font-bold">{s.label}</span>
              <span className="block text-[10px] leading-tight opacity-75">{s.hint}</span>
            </button>
          ))}
        </div>
        {severity === "CRITICAL" && <p className="mt-2 text-xs font-semibold text-danger">If anyone is in danger, also call 112 now (button below).</p>}
      </div>
      <div>
        <label className="label" htmlFor="concern-body">3. Describe it in a few words</label>
        <textarea id="concern-body" value={body} onChange={(e) => setBody(e.target.value)} maxLength={1000} rows={3} placeholder="Who, what, how many people…" className="input" />
      </div>
      <button onClick={submit} disabled={!ready || busy} className="btn h-14 w-full rounded-2xl bg-danger text-lg text-white hover:bg-danger/90 disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100">
        <ShieldAlert className="size-5" /> {busy ? "Sending…" : ready ? "Send to situation room" : "Choose what happened and describe it"}
      </button>
    </div>
  );
}

export function MyConcerns({ concerns, onReply }: { concerns: ConcernItem[]; onReply: (id: string, body: string) => Promise<boolean> }) {
  // Until the agent opens or closes one, the newest unresolved concern is open,
  // including one raised after the page loaded.
  const [picked, setOpen] = useState<string | null | undefined>(undefined);
  const open = picked === undefined ? (concerns.find((c) => c.status !== "RESOLVED")?.id ?? null) : picked;
  if (!concerns.length) return null;
  return (
    <div className="space-y-2.5">
      <p className="label">Your concerns</p>
      {concerns.map((c) => {
        const st = STATUS[c.status] ?? STATUS.OPEN;
        const expanded = open === c.id;
        const lastAdmin = [...c.messages].reverse().find((m) => !m.mine);
        return (
          <div key={c.id} className={cn("card overflow-hidden", c.severity === "CRITICAL" && c.status !== "RESOLVED" && "border-danger/40")}>
            <button onClick={() => setOpen(expanded ? null : c.id)} className="flex w-full items-start gap-3 p-4 text-left" aria-expanded={expanded}>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-bold", st.cls)}>{st.label}</span>
                  <span className="text-xs text-muted-foreground">{when(c.at)}</span>
                </div>
                <p className="mt-1.5 font-bold">{CAT_LABEL[c.category] ?? c.category}</p>
                <p className="truncate text-sm text-muted-foreground">{expanded ? c.body : lastAdmin ? `Situation room: ${lastAdmin.body}` : c.body}</p>
              </div>
              <ChevronRight className={cn("mt-1 size-5 shrink-0 text-muted-foreground transition-transform", expanded && "rotate-90")} />
            </button>
            {expanded && <Thread concern={c} onReply={onReply} />}
          </div>
        );
      })}
    </div>
  );
}

function Thread({ concern, onReply }: { concern: ConcernItem; onReply: (id: string, body: string) => Promise<boolean> }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  async function send() {
    if (!text.trim()) return;
    setBusy(true);
    if (await onReply(concern.id, text)) setText("");
    setBusy(false);
  }
  return (
    <div className="border-t border-border bg-muted/40 p-3">
      <ol className="space-y-2">
        {concern.messages.map((m) =>
          m.isEvent ? (
            <li key={m.id} className="mx-auto w-fit max-w-[90%] rounded-full bg-card px-3 py-1 text-center text-xs font-semibold text-primary ring-1 ring-border">
              {m.body} · {when(m.at)}
            </li>
          ) : (
            <li key={m.id} className={cn("max-w-[85%] rounded-2xl px-3.5 py-2 text-sm", m.mine ? "ml-auto rounded-br-md bg-primary text-white" : "rounded-bl-md bg-card ring-1 ring-border")}>
              {!m.mine && <p className="text-[11px] font-bold text-primary">{m.by}</p>}
              <p className="whitespace-pre-line">{m.body}</p>
              <p className={cn("mt-0.5 text-right text-[10px]", m.mine ? "text-white/70" : "text-muted-foreground")}>{when(m.at)}</p>
            </li>
          ),
        )}
      </ol>
      {concern.status !== "RESOLVED" && (
        <div className="mt-3 flex gap-2">
          <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} maxLength={1000} placeholder="Add an update…" className="input h-12 flex-1 rounded-xl" aria-label="Reply" />
          <button onClick={send} disabled={busy || !text.trim()} className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary text-white disabled:opacity-50" aria-label="Send reply">
            <Send className="size-5" />
          </button>
        </div>
      )}
    </div>
  );
}
