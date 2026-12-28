import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { currentAdmin } from "@/lib/auth";
import { getBase } from "@/lib/hosts";
import portrait from "../../../../public/images/shanana-portrait.webp";
import { AdminLoginForm } from "./form";

export const metadata = { title: "Sign in" };

export default async function AdminLogin() {
  if (await currentAdmin()) redirect((await getBase("monitor")) || "/");
  return (
    <AuthShell
      photo={portrait}
      photoAlt="Hon. Ayedun Taiwo (Shanana)"
      eyebrow="Situation room"
      title={<>Election-day <span className="text-gold-500">monitoring</span></>}
      lead="Live figures from every polling unit in Oshodi–Isolo Federal Constituency I. Campaign staff only."
      brandSub="Back office"
    >
      <AdminLoginForm />
    </AuthShell>
  );
}
