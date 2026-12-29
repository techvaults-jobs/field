import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { InstallApp } from "@/components/install-app";
import { currentAgent } from "@/lib/auth";
import { getBase } from "@/lib/hosts";
import standing from "../../../../public/images/shanana-standing.webp";
import { LoginForm } from "./login-form";

export const metadata = { title: "Agent sign in" };

export default async function AgentLogin() {
  const base = await getBase("field");
  if (await currentAgent()) redirect(base || "/");
  return (
    <AuthShell
      photo={standing}
      photoAlt="Hon. Ayedun Taiwo (Shanana)"
      eyebrow="Polling unit agents"
      title={<>Election day <span className="text-gold-500">report</span></>}
      lead="Sign in with the phone number and 6-digit PIN your coordinator sent you."
      homeHref={base || "/"}
      brandSub="Field reporting"
      footer={
        <>
          No agent at your polling unit?{" "}
          <Link href={`${base}/join`} className="font-semibold text-primary underline-offset-4 hover:underline">Volunteer to be one</Link>
        </>
      }
    >
      <LoginForm />
      <InstallApp variant="button" className="mt-4 w-full" />
    </AuthShell>
  );
}
