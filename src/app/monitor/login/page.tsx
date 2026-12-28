import { redirect } from "next/navigation";
import { Brand } from "@/components/brand";
import { currentAdmin } from "@/lib/auth";
import { getBase } from "@/lib/hosts";
import { AdminLoginForm } from "./form";

export const metadata = { title: "Sign in" };

export default async function AdminLogin() {
  if (await currentAdmin()) redirect((await getBase("monitor")) || "/");
  return (
    <main className="flex min-h-dvh items-center justify-center bg-brand-900 p-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-white"><Brand sub="Election-day monitoring · Back office" /></div>
        <AdminLoginForm />
      </div>
    </main>
  );
}
