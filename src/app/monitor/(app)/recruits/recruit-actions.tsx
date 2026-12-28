"use client";

import { useActionState } from "react";
import { PinReveal } from "@/components/pin-reveal";
import { approveRecruit, rejectRecruit } from "../../actions";

export function RecruitActions({ id, name, needsUnit, fieldUrl }: { id: string; name: string; needsUnit: boolean; fieldUrl: string }) {
  const [state, action, pending] = useActionState(approveRecruit, undefined);
  if (state?.pin && state.phone) return <div className="md:w-80"><PinReveal name={name} phone={state.phone} pin={state.pin} fieldUrl={fieldUrl} /></div>;
  return (
    <div className="space-y-2 md:w-80">
      <form action={action} className="flex gap-2">
        <input type="hidden" name="recruitId" value={id} />
        <input name="unit" list="polling-units" required={needsUnit} placeholder={needsUnit ? "Assign ward/unit" : "Keep chosen unit, or change"} className="input py-1.5 text-sm" />
        <button disabled={pending} className="btn-primary px-3 py-1.5 text-sm">Make agent</button>
      </form>
      <form action={rejectRecruit}>
        <input type="hidden" name="recruitId" value={id} />
        <button className="text-xs text-muted-foreground hover:text-danger">Decline</button>
      </form>
      {state?.error && <p className="text-xs text-danger">{state.error}</p>}
    </div>
  );
}
