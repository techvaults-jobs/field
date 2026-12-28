"use client";

import { useActionState } from "react";
import { loginAgent } from "../actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAgent, undefined);
  return (
    <form action={action} className="card space-y-4 p-5">
      <div>
        <label className="label" htmlFor="phone">Phone number</label>
        <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" required placeholder="0803 123 4567" className="field-input" />
      </div>
      <div>
        <label className="label" htmlFor="pin">6-digit PIN</label>
        <input id="pin" name="pin" type="password" inputMode="numeric" pattern="\d{6}" maxLength={6} autoComplete="current-password" required className="field-input tracking-[.5em]" />
      </div>
      {state?.error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm font-medium text-red-700">{state.error}</p>}
      <button disabled={pending} className="btn-primary w-full text-lg">{pending ? "Signing in…" : "Sign in"}</button>
    </form>
  );
}
