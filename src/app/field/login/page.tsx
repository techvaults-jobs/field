import Link from "next/link";
import { redirect } from "next/navigation";
import { Brand } from "@/components/brand";
import { currentAgent } from "@/lib/auth";
import { getBase } from "@/lib/hosts";
import { LoginForm } from "./login-form";

export const metadata = { title: "Agent sign in" };

export default async function AgentLogin() {
  const base = await getBase("field");
  if (await currentAgent()) redirect(base || "/");
  return (
    <main className="flex min-h-dvh flex-col">
      <header className="bg-brand-900 px-5 pt-10 pb-16 text-white">
        <Brand sub="Field reporting · Polling unit agents" />
        <h1 className="mt-8 text-3xl font-bold">Election day report</h1>
        <p className="mt-1 text-white/75">Sign in with the phone number and PIN your coordinator gave you.</p>
      </header>
      <div className="-mt-10 px-4">
        <LoginForm />
        <p className="mt-6 text-center text-sm text-neutral-600">
          No agent at your polling unit?{" "}
          <Link href={`${base}/join`} className="font-semibold text-brand-700 underline">Volunteer to be one</Link>
        </p>
      </div>
    </main>
  );
}
