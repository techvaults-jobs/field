"use client";

import { useActionState } from "react";
import { createAdminUser } from "../../actions";

export function NewUserForm() {
  const [state, action, pending] = useActionState(createAdminUser, undefined);
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <input name="name" required placeholder="Name" className="input" aria-label="Name" />
      <input name="email" type="email" required placeholder="Email" className="input" aria-label="Email" />
      <input name="password" type="password" required minLength={10} placeholder="Password (10+ characters)" className="input" aria-label="Password" autoComplete="new-password" />
      <select name="role" className="input" aria-label="Role" defaultValue="VIEWER">
        <option value="VIEWER">Viewer (read-only)</option>
        <option value="ADMIN">Admin</option>
      </select>
      <button disabled={pending} className="btn-primary sm:col-span-2">{pending ? "Saving…" : "Add user"}</button>
      {state?.error && <p className="text-sm text-red-700 sm:col-span-2">{state.error}</p>}
      {state?.ok && <p className="text-sm text-brand-700 sm:col-span-2">{state.ok}</p>}
    </form>
  );
}
