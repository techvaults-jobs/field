"use client";

import { useActionState, useState } from "react";
import { PinReveal } from "@/components/pin-reveal";
import { createAgent, resetAgentPin, updateAgent } from "../../actions";

const LIST = "polling-units";

export function NewAgentForm({ fieldUrl }: { fieldUrl: string }) {
  const [state, action, pending] = useActionState(createAgent, undefined);
  return (
    <div className="space-y-3">
      <form action={action} className="grid gap-3 md:grid-cols-[1fr_1fr_1.5fr_auto] md:items-end">
        <div>
          <label className="label text-xs" htmlFor="na-name">Full name</label>
          <input id="na-name" name="name" required className="input" />
        </div>
        <div>
          <label className="label text-xs" htmlFor="na-phone">Phone</label>
          <input id="na-phone" name="phone" type="tel" required placeholder="0803…" className="input" />
        </div>
        <div>
          <label className="label text-xs" htmlFor="na-unit">Polling unit</label>
          <input id="na-unit" name="unit" list={LIST} placeholder="Type ward/unit, e.g. RA01/011" className="input" />
        </div>
        <button disabled={pending} className="btn-primary py-2">{pending ? "Adding…" : "Add agent"}</button>
      </form>
      {state?.error && <p className="text-sm text-red-700">{state.error}</p>}
      {state?.pin && state.phone && <PinReveal phone={state.phone} pin={state.pin} fieldUrl={fieldUrl} />}
    </div>
  );
}

export function AgentActions({ agent, fieldUrl }: { agent: { id: string; name: string; status: string; unit: string }; fieldUrl: string }) {
  const [open, setOpen] = useState(false);
  const [pinState, pinAction, pinPending] = useActionState(resetAgentPin, undefined);
  const [state, action, pending] = useActionState(updateAgent, undefined);
  if (!open) return <button onClick={() => setOpen(true)} className="text-sm font-medium text-brand-700 hover:underline">Manage</button>;
  return (
    <div className="w-72 space-y-2">
      <form action={action} className="flex gap-2">
        <input type="hidden" name="agentId" value={agent.id} />
        <input name="unit" list={LIST} defaultValue={agent.unit} placeholder="Ward/unit" className="input py-1 text-sm" aria-label="Polling unit" />
        <button disabled={pending} className="btn-ghost px-2.5 py-1 text-xs">Move</button>
      </form>
      <div className="flex flex-wrap gap-2">
        <form action={pinAction}>
          <input type="hidden" name="agentId" value={agent.id} />
          <button disabled={pinPending} className="btn-ghost px-2.5 py-1 text-xs">New PIN</button>
        </form>
        <form action={action}>
          <input type="hidden" name="agentId" value={agent.id} />
          <input type="hidden" name="status" value={agent.status === "ACTIVE" ? "DISABLED" : "ACTIVE"} />
          <button disabled={pending} className={`btn-ghost px-2.5 py-1 text-xs ${agent.status === "ACTIVE" ? "text-red-700" : ""}`}>
            {agent.status === "ACTIVE" ? "Disable" : "Enable"}
          </button>
        </form>
        <button onClick={() => setOpen(false)} className="px-2 text-xs text-neutral-500">Close</button>
      </div>
      {state?.error && <p className="text-xs text-red-700">{state.error}</p>}
      {state?.ok && <p className="text-xs text-brand-700">{state.ok}</p>}
      {pinState?.pin && pinState.phone && <PinReveal name={agent.name} phone={pinState.phone} pin={pinState.pin} fieldUrl={fieldUrl} />}
    </div>
  );
}
