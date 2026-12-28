"use client";

import { useActionState, useState } from "react";
import { submitRecruit } from "../actions";

type Ward = { id: string; label: string; units: { id: string; label: string; open: boolean }[] };

export function JoinForm({ wards }: { wards: Ward[] }) {
  const [state, action, pending] = useActionState(submitRecruit, undefined);
  const [wardId, setWardId] = useState("");
  const ward = wards.find((w) => w.id === wardId);
  const open = ward?.units.filter((u) => u.open) ?? [];
  const taken = ward?.units.filter((u) => !u.open) ?? [];

  if (state?.ok)
    return (
      <div className="card p-6 text-center">
        <p className="text-4xl">🙌</p>
        <p className="mt-2 text-lg font-bold text-brand-800">{state.ok}</p>
      </div>
    );

  return (
    <form action={action} className="card space-y-4 p-5">
      <div>
        <label className="label" htmlFor="name">Full name</label>
        <input id="name" name="name" required minLength={3} autoComplete="name" className="input" />
      </div>
      <div>
        <label className="label" htmlFor="phone">Phone number (WhatsApp if possible)</label>
        <input id="phone" name="phone" type="tel" inputMode="tel" required placeholder="0803 123 4567" className="input" />
      </div>
      <div>
        <label className="label" htmlFor="wardId">Ward</label>
        <select id="wardId" name="wardId" required value={wardId} onChange={(e) => setWardId(e.target.value)} className="input">
          <option value="">Choose your ward</option>
          {wards.map((w) => <option key={w.id} value={w.id}>{w.label}</option>)}
        </select>
      </div>
      {ward && (
        <div>
          <label className="label" htmlFor="pollingUnitId">Polling unit</label>
          <select id="pollingUnitId" name="pollingUnitId" className="input">
            <option value="">Not sure — assign me</option>
            {open.length > 0 && (
              <optgroup label={`Needs an agent (${open.length})`}>
                {open.map((u) => <option key={u.id} value={u.id}>{u.label}</option>)}
              </optgroup>
            )}
            {taken.length > 0 && (
              <optgroup label="Already has an agent">
                {taken.map((u) => <option key={u.id} value={u.id}>{u.label}</option>)}
              </optgroup>
            )}
          </select>
        </div>
      )}
      <label className="flex items-center gap-3 text-sm">
        <input type="checkbox" name="votesHere" className="size-5 accent-brand-700" /> I am registered to vote at this polling unit
      </label>
      <label className="flex items-center gap-3 text-sm">
        <input type="checkbox" name="hasPvc" className="size-5 accent-brand-700" /> I have my PVC
      </label>
      <div>
        <label className="label" htmlFor="note">Anything else? (optional)</label>
        <textarea id="note" name="note" rows={2} maxLength={500} className="input" />
      </div>
      {state?.error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm font-medium text-red-700">{state.error}</p>}
      <button disabled={pending} className="btn-gold w-full text-lg">{pending ? "Sending…" : "Volunteer as agent"}</button>
    </form>
  );
}
