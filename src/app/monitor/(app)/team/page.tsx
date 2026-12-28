import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { removeAdminUser } from "../../actions";
import { NewUserForm } from "./new-user-form";

export const metadata = { title: "Team" };

export default async function Team() {
  const me = await requireAdmin();
  const users = await prisma.adminUser.findMany({ orderBy: { createdAt: "asc" }, select: { id: true, name: true, email: true, role: true } });
  return (
    <div className="max-w-3xl space-y-5">
      <h1 className="text-2xl font-bold text-brand-900">Back-office team</h1>
      <p className="text-sm text-neutral-600"><b>Admins</b> manage agents, recruits and corrections. <b>Viewers</b> can only watch the figures.</p>
      <ul className="card divide-y divide-neutral-100">
        {users.map((u) => (
          <li key={u.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
            <div>
              <p className="font-medium">{u.name}{u.id === me.id && " (you)"}</p>
              <p className="text-xs text-neutral-500">{u.email} · {u.role === "ADMIN" ? "Admin" : "Viewer"}</p>
            </div>
            {me.role === "ADMIN" && u.id !== me.id && (
              <form action={removeAdminUser}>
                <input type="hidden" name="userId" value={u.id} />
                <button className="text-xs text-red-700 hover:underline">Remove</button>
              </form>
            )}
          </li>
        ))}
      </ul>
      {me.role === "ADMIN" && (
        <section className="card p-5">
          <h2 className="mb-3 font-semibold">Give someone access</h2>
          <NewUserForm />
        </section>
      )}
    </div>
  );
}
