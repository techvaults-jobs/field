"use client";

import { CheckCircle2, UserPlus } from "lucide-react";
import { useActionState, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
      <Card className="p-8 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-success-soft text-success"><CheckCircle2 className="size-7" /></span>
        <p className="mt-4 text-lg font-bold text-brand-900">{state.ok}</p>
        <p className="mt-1 text-sm text-muted-foreground">Keep your phone close. You will get your sign-in PIN on WhatsApp once you are confirmed.</p>
      </Card>
    );

  return (
    <Card className="p-6 sm:p-7">
      <h2 className="text-xl font-bold text-brand-900">Volunteer as agent</h2>
      <p className="mt-1 text-sm text-muted-foreground">Takes a minute. A coordinator will call you to confirm.</p>
      <form action={action} className="mt-6 space-y-4">
        <div>
          <Label htmlFor="name">Full name</Label>
          <Input id="name" name="name" required minLength={3} autoComplete="name" />
        </div>
        <div>
          <Label htmlFor="phone">Phone number (WhatsApp if possible)</Label>
          <Input id="phone" name="phone" type="tel" inputMode="tel" required placeholder="0803 123 4567" />
        </div>
        <div>
          <Label htmlFor="wardId">Ward</Label>
          <select id="wardId" name="wardId" required value={wardId} onChange={(e) => setWardId(e.target.value)} className="input">
            <option value="">Choose your ward</option>
            {wards.map((w) => <option key={w.id} value={w.id}>{w.label}</option>)}
          </select>
        </div>
        {ward && (
          <div>
            <Label htmlFor="pollingUnitId">Polling unit</Label>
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
        <div className="space-y-2.5 rounded-xl bg-muted p-3.5">
          <label className="flex items-center gap-3 text-sm"><input type="checkbox" name="votesHere" className="size-5 accent-primary" /> I am registered to vote at this polling unit</label>
          <label className="flex items-center gap-3 text-sm"><input type="checkbox" name="hasPvc" className="size-5 accent-primary" /> I have my PVC</label>
        </div>
        <div>
          <Label htmlFor="note">Anything else? (optional)</Label>
          <Textarea id="note" name="note" rows={2} maxLength={500} />
        </div>
        {state?.error && <Alert tone="danger">{state.error}</Alert>}
        <Button variant="brand" size="xl" disabled={pending} className="w-full">
          <UserPlus className="size-5" /> {pending ? "Sending…" : "Volunteer as agent"}
        </Button>
      </form>
    </Card>
  );
}
