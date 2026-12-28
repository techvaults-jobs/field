import { prisma } from "@/lib/db";
import { readSession } from "@/lib/session";
import { readPhoto } from "@/lib/uploads";

// Pictures are private: back-office users see all, an agent sees their own.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const photo = await prisma.photo.findUnique({ where: { id } });
  if (!photo) return new Response("Not found", { status: 404 });
  const adminId = await readSession("admin");
  const agentId = adminId ? null : await readSession("agent");
  if (!adminId && (!agentId || agentId !== photo.agentId)) return new Response("Forbidden", { status: 403 });
  try {
    const bytes = await readPhoto(photo.fileName);
    return new Response(new Uint8Array(bytes), {
      headers: { "Content-Type": photo.mime, "Cache-Control": "private, max-age=86400" },
    });
  } catch {
    return new Response("File missing", { status: 404 });
  }
}
