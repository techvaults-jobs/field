import { prisma } from "./db";

/** "RA01/011" or "RA01/011 — Oremeji St…" -> polling unit id. */
export async function resolveUnitRef(ref: string): Promise<string | null | "invalid"> {
  const m = ref.trim().match(/^([A-Za-z]{2}\d{2})\s*\/\s*(\d{1,3})/);
  if (!ref.trim()) return null;
  if (!m) return "invalid";
  const unit = await prisma.pollingUnit.findFirst({
    where: { ward: { code: m[1].toUpperCase() }, code: m[2].padStart(3, "0") },
    select: { id: true },
  });
  return unit?.id ?? "invalid";
}
