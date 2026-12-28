"use client";

import { Camera, CheckCircle2, CloudOff, History, Minus, Plus, Send, Vote, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { anomalies, FIGURE_KEYS, FIGURE_LABELS, fmt, type Figures } from "@/lib/figures";
import { submitPhoto, submitReport, type ReportInput } from "./actions";

type Unit = Figures & { isFinal: boolean; lastReportAt: string | null };
type Entry = Figures & { id: string; at: string; by: string; isFinal: boolean; note: string | null };
type PhotoItem = { id: string; kind: string; comment: string | null; at: string };

const OUTBOX = "fm_outbox";
const time = (iso: string) => new Date(iso).toLocaleTimeString("en-NG", { hour: "2-digit", minute: "2-digit" });

function readOutbox(): ReportInput[] {
  try {
    return JSON.parse(localStorage.getItem(OUTBOX) ?? "[]");
  } catch {
    return [];
  }
}
function writeOutbox(items: ReportInput[]) {
  try {
    localStorage.setItem(OUTBOX, JSON.stringify(items));
  } catch {}
}

const toNum = (s: string) => (s.trim() === "" ? null : Number(s));
const validNum = (n: number | null) => n == null || (Number.isInteger(n) && n >= 0 && n <= 100_000);

type Tab = "count" | "turnout" | "photo" | "final" | "history";

export function FieldConsole({ unit, history, photos }: { unit: Unit; history: Entry[]; photos: PhotoItem[] }) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("count");
  const [queued, setQueued] = useState(0);
  const [flash, setFlash] = useState<{ ok: boolean; text: string } | null>(null);
  const [photoKind, setPhotoKind] = useState("GENERAL");

  const notify = (ok: boolean, text: string) => {
    setFlash({ ok, text });
    setTimeout(() => setFlash(null), 5000);
  };

  // Resend anything saved while the network was down, oldest first.
  const flush = useCallback(async () => {
    const items = readOutbox();
    setQueued(items.length);
    if (!items.length) return;
    let sent = 0;
    const left = [...items];
    while (left.length) {
      try {
        const res = await submitReport(left[0]);
        if (!res.ok) notify(false, `A saved report could not be sent: ${res.error}`);
        left.shift();
        sent++;
      } catch {
        break; // still offline
      }
    }
    writeOutbox(left);
    setQueued(left.length);
    if (sent) router.refresh();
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

  async function send(figures: Partial<Figures>, extra: { isFinal?: boolean; note?: string | null } = {}) {
    const input: ReportInput = { ...figures, ...extra, clientId: crypto.randomUUID(), capturedAt: new Date().toISOString() };
    try {
      const res = await submitReport(input);
      if (!res.ok) return notify(false, res.error), false;
      notify(true, `Sent at ${time(input.capturedAt)}`);
      router.refresh();
      return true;
    } catch {
      const items = [...readOutbox(), input];
      writeOutbox(items);
      setQueued(items.length);
      notify(true, "No network. Saved on this phone — it will send by itself when network returns.");
      return true;
    }
  }

  const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: "count", label: "Live count", icon: <Vote className="size-5" /> },
    { id: "turnout", label: "Turnout", icon: <Users className="size-5" /> },
    { id: "photo", label: "I-Report", icon: <Camera className="size-5" /> },
    { id: "final", label: "Final", icon: <CheckCircle2 className="size-5" /> },
    { id: "history", label: "History", icon: <History className="size-5" /> },
  ];

  return (
    <div>
      <CurrentFigures unit={unit} />
      {queued > 0 && (
        <div className="mx-4 mt-3 flex items-center gap-2 rounded-xl bg-amber-100 p-3 text-sm font-medium text-amber-900">
          <CloudOff className="size-5 shrink-0" /> {queued} report{queued > 1 ? "s" : ""} waiting for network.
          <button onClick={flush} className="ml-auto underline">Retry</button>
        </div>
      )}
      {flash && (
        <div role="status" className={`fixed inset-x-4 top-4 z-50 mx-auto max-w-md rounded-xl p-4 font-semibold shadow-lg ${flash.ok ? "bg-brand-800 text-white" : "bg-red-600 text-white"}`}>
          {flash.text}
        </div>
      )}
      <nav className="sticky top-0 z-10 mt-3 grid grid-cols-5 border-y border-neutral-200 bg-white">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex flex-col items-center gap-1 py-2.5 text-[11px] font-semibold ${tab === t.id ? "border-b-2 border-brand-700 text-brand-800" : "text-neutral-500"}`}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </nav>
      <div className="p-4">
        {tab === "count" && <LiveCount unit={unit} send={send} />}
        {tab === "turnout" && <Turnout unit={unit} send={send} />}
        {tab === "photo" && <IReport kind={photoKind} setKind={setPhotoKind} photos={photos} notify={notify} onSent={() => router.refresh()} />}
        {tab === "final" && (
          <FinalResult
            unit={unit}
            send={send}
            goToSheet={() => {
              setPhotoKind("RESULT_SHEET");
              setTab("photo");
            }}
          />
        )}
        {tab === "history" && <HistoryList history={history} />}
      </div>
    </div>
  );
}

function CurrentFigures({ unit }: { unit: Unit }) {
  const total = (unit.votesFor ?? 0) + (unit.votesAgainst ?? 0);
  const share = total ? Math.round(((unit.votesFor ?? 0) / total) * 100) : null;
  return (
    <section className="mx-4 -mt-0 pt-4">
      <div className="grid grid-cols-3 gap-2 text-center">
        {[
          ["Registered", unit.registered],
          ["Accredited", unit.accredited],
          ["Votes cast", unit.votesCast],
        ].map(([k, v]) => (
          <div key={k as string} className="card p-2.5">
            <p className="text-[11px] font-semibold text-neutral-500 uppercase">{k}</p>
            <p className="text-xl font-bold tabular-nums">{fmt(v as number | null)}</p>
          </div>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <div className="rounded-2xl bg-for p-3 text-white">
          <p className="text-xs font-semibold uppercase opacity-85">For Shanana</p>
          <p className="text-3xl font-black tabular-nums">{fmt(unit.votesFor)}</p>
        </div>
        <div className="rounded-2xl bg-against p-3 text-white">
          <p className="text-xs font-semibold uppercase opacity-85">Against</p>
          <p className="text-3xl font-black tabular-nums">{fmt(unit.votesAgainst)}</p>
        </div>
      </div>
      <p className="mt-2 text-center text-xs text-neutral-500">
        {unit.isFinal ? "✅ Final result sent · " : ""}
        {share != null ? `${share}% for us · ` : ""}
        {unit.lastReportAt ? `Last update ${time(unit.lastReportAt)}` : "Nothing sent yet"}
      </p>
    </section>
  );
}

function Stepper({ label, value, onChange, tone }: { label: string; value: string; onChange: (v: string) => void; tone: "for" | "against" }) {
  const bump = (d: number) => onChange(String(Math.max(0, (Number(value) || 0) + d)));
  const color = tone === "for" ? "text-for border-for/40" : "text-against border-against/40";
  return (
    <div className={`card border-2 p-4 ${color}`}>
      <label className="text-sm font-bold uppercase">{label}</label>
      <div className="mt-2 flex items-center gap-2">
        <button type="button" onClick={() => bump(-1)} className="btn-ghost size-14 shrink-0 p-0" aria-label={`${label} minus one`}>
          <Minus />
        </button>
        <input value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))} inputMode="numeric" className="field-input text-center text-3xl text-neutral-900" aria-label={label} />
        <button type="button" onClick={() => bump(1)} className="btn-ghost size-14 shrink-0 p-0" aria-label={`${label} plus one`}>
          <Plus />
        </button>
      </div>
      <div className="mt-2 grid grid-cols-3 gap-2">
        {[5, 10, 20].map((n) => (
          <button key={n} type="button" onClick={() => bump(n)} className="rounded-lg bg-neutral-100 py-2 text-sm font-semibold text-neutral-800">
            +{n}
          </button>
        ))}
      </div>
    </div>
  );
}

type SendFn = (f: Partial<Figures>, extra?: { isFinal?: boolean; note?: string | null }) => Promise<boolean>;

function LiveCount({ unit, send }: { unit: Unit; send: SendFn }) {
  const [forV, setFor] = useState(String(unit.votesFor ?? 0));
  const [against, setAgainst] = useState(String(unit.votesAgainst ?? 0));
  const [busy, setBusy] = useState(false);

  async function submit() {
    const f = toNum(forV) ?? 0;
    const a = toNum(against) ?? 0;
    const drops = [f < (unit.votesFor ?? 0) && "For", a < (unit.votesAgainst ?? 0) && "Against"].filter(Boolean);
    if (drops.length && !confirm(`${drops.join(" and ")} is lower than what you sent before. Counts normally only go up. Send anyway?`)) return;
    setBusy(true);
    await send({ votesFor: f, votesAgainst: a });
    setBusy(false);
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-neutral-600">
        Send the running count <b>every 5–10 minutes</b> while voting goes on. Always send the <b>total so far</b>, not just the new votes.
      </p>
      <Stepper label="For Shanana (APC)" value={forV} onChange={setFor} tone="for" />
      <Stepper label="Against (all other parties)" value={against} onChange={setAgainst} tone="against" />
      <button onClick={submit} disabled={busy} className="btn-gold w-full py-4 text-lg">
        <Send className="size-5" /> {busy ? "Sending…" : "Send count"}
      </button>
    </div>
  );
}

function NumberField({ name, label, hint, current, value, onChange }: { name: string; label: string; hint?: string; current: number | null; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label className="label" htmlFor={name}>{label}</label>
      {hint && <p className="-mt-0.5 mb-1.5 text-xs text-neutral-500">{hint}</p>}
      <input id={name} value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))} inputMode="numeric" placeholder={current != null ? `Now: ${current}` : "Enter number"} className="field-input" />
    </div>
  );
}

function Turnout({ unit, send }: { unit: Unit; send: SendFn }) {
  const [v, setV] = useState({ registered: "", accredited: "", votesCast: "" });
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof v) => (s: string) => setV((p) => ({ ...p, [k]: s }));
  const figures = { registered: toNum(v.registered), accredited: toNum(v.accredited), votesCast: toNum(v.votesCast) };
  const warn = anomalies({ ...unit, ...Object.fromEntries(Object.entries(figures).filter(([, x]) => x != null)) });

  async function submit() {
    const filled = Object.fromEntries(Object.entries(figures).filter(([, x]) => x != null));
    if (!Object.keys(filled).length) return;
    setBusy(true);
    if (await send(filled)) setV({ registered: "", accredited: "", votesCast: "" });
    setBusy(false);
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-neutral-600">Fill in only what you have now. You can update any number again later — the latest one counts.</p>
      <NumberField name="registered" label="1. Registered voters" hint="From the INEC register pasted at the polling unit." current={unit.registered} value={v.registered} onChange={set("registered")} />
      <NumberField name="accredited" label="2. Accredited voters" hint="People accredited (BVAS) so far. Update as it grows." current={unit.accredited} value={v.accredited} onChange={set("accredited")} />
      <NumberField name="votesCast" label="3. Total votes cast" hint="Everyone who has actually voted, all parties." current={unit.votesCast} value={v.votesCast} onChange={set("votesCast")} />
      {warn.length > 0 && <Warnings items={warn} />}
      <button onClick={submit} disabled={busy || !Object.values(figures).some((x) => x != null)} className="btn-gold w-full py-4 text-lg">
        <Send className="size-5" /> {busy ? "Sending…" : "Send"}
      </button>
    </div>
  );
}

function Warnings({ items }: { items: string[] }) {
  return (
    <div className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
      <p className="font-semibold">Please double-check:</p>
      <ul className="ml-4 list-disc">{items.map((w) => <li key={w}>{w}</li>)}</ul>
      <p className="mt-1 text-xs">You can still send if these are the real numbers.</p>
    </div>
  );
}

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

  async function submit() {
    setBusy(true);
    if (await send(figures, { isFinal: true, note: note.trim() || null })) setConfirmed(false);
    setBusy(false);
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-neutral-600">
        After counting ends, copy the figures from the <b>official result sheet (EC8A)</b> and send them here. Then take a clear picture of the sheet.
      </p>
      {unit.isFinal && <p className="rounded-xl bg-brand-100 p-3 text-sm font-semibold text-brand-800">A final result has been sent. Send again only to correct it.</p>}
      {FIGURE_KEYS.map((k) => (
        <NumberField key={k} name={`final-${k}`} label={FIGURE_LABELS[k]} current={unit[k]} value={v[k]} onChange={(s) => setV((p) => ({ ...p, [k]: s }))} />
      ))}
      <div>
        <label className="label" htmlFor="final-note">Comment (optional)</label>
        <textarea id="final-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={2} className="input" />
      </div>
      {warn.length > 0 && <Warnings items={warn} />}
      <label className="flex items-start gap-3 rounded-xl bg-white p-3 text-sm">
        <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-0.5 size-5 accent-brand-700" />
        These numbers match the official result sheet signed at my polling unit.
      </label>
      <button onClick={submit} disabled={busy || !confirmed || missing.length > 0 || invalid} className="btn-primary w-full py-4 text-lg">
        {busy ? "Sending…" : "Send final result"}
      </button>
      {missing.length > 0 && <p className="text-center text-xs text-neutral-500">Fill in: {missing.map((k) => FIGURE_LABELS[k]).join(", ")}</p>}
      <button onClick={goToSheet} className="btn-ghost w-full">
        <Camera className="size-5" /> Take picture of result sheet
      </button>
    </div>
  );
}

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

function IReport({ kind, setKind, photos, notify, onSent }: { kind: string; setKind: (k: string) => void; photos: PhotoItem[]; notify: (ok: boolean, t: string) => void; onSent: () => void }) {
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
    try {
      const blob = await compress(file);
      const fd = new FormData();
      fd.set("photo", new File([blob], "photo.jpg", { type: blob.type || file.type }));
      fd.set("kind", kind);
      fd.set("comment", comment);
      const res = await submitPhoto(undefined, fd);
      if (res?.error) notify(false, res.error);
      else {
        notify(true, res?.ok ?? "Sent");
        pick(null);
        setComment("");
        onSent();
      }
    } catch {
      notify(false, "No network. Your picture is still here — press Send again when you have network.");
    }
    setBusy(false);
  }

  const kinds = [
    ["GENERAL", "Situation"],
    ["INCIDENT", "Incident"],
    ["RESULT_SHEET", "Result sheet"],
  ];

  return (
    <div className="space-y-4">
      <p className="text-sm text-neutral-600">Send a picture of what is happening — queues, materials, incidents, or the final result sheet — with a short comment.</p>
      <div className="grid grid-cols-3 gap-2">
        {kinds.map(([id, label]) => (
          <button key={id} type="button" onClick={() => setKind(id)} className={`rounded-xl border-2 py-2.5 text-sm font-semibold ${kind === id ? (id === "INCIDENT" ? "border-against bg-red-50 text-against" : "border-brand-700 bg-brand-50 text-brand-800") : "border-neutral-200 bg-white text-neutral-600"}`}>
            {label}
          </button>
        ))}
      </div>
      <label className="card flex min-h-44 cursor-pointer flex-col items-center justify-center gap-2 border-2 border-dashed p-3 text-neutral-500">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="Selected" className="max-h-72 rounded-lg object-contain" />
        ) : (
          <>
            <Camera className="size-10" />
            <span className="font-semibold">Tap to take a picture</span>
          </>
        )}
        <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => pick(e.target.files?.[0] ?? null)} />
      </label>
      <div>
        <label className="label" htmlFor="comment">Comment</label>
        <textarea id="comment" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1000} rows={3} placeholder="What is happening?" className="input" />
      </div>
      <button onClick={submit} disabled={!file || busy} className="btn-gold w-full py-4 text-lg">
        <Send className="size-5" /> {busy ? "Sending picture…" : "Send I-Report"}
      </button>
      {photos.length > 0 && (
        <div>
          <p className="label">Your recent pictures</p>
          <div className="grid grid-cols-3 gap-2">
            {photos.map((p) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={p.id} src={`/api/photos/${p.id}`} alt={p.comment ?? p.kind} className="aspect-square rounded-lg object-cover" loading="lazy" />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function HistoryList({ history }: { history: Entry[] }) {
  if (!history.length) return <p className="text-center text-neutral-500">Nothing sent yet.</p>;
  return (
    <ol className="space-y-2">
      {history.map((h) => (
        <li key={h.id} className="card p-3 text-sm">
          <div className="flex justify-between text-xs text-neutral-500">
            <span className="font-semibold text-neutral-800">{time(h.at)}{h.isFinal && " · FINAL"}</span>
            <span>{h.by}</span>
          </div>
          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5">
            {FIGURE_KEYS.filter((k) => h[k] != null).map((k) => (
              <span key={k}>
                {FIGURE_LABELS[k].replace(" (APC)", "").replace(" (all others)", "")}: <b className="tabular-nums">{fmt(h[k])}</b>
              </span>
            ))}
          </div>
          {h.note && <p className="mt-1 text-neutral-600 italic">“{h.note}”</p>}
        </li>
      ))}
    </ol>
  );
}
