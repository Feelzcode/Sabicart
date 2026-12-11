import { requireAdmin } from "@/server/admin";
import { exportData } from "@/server/data-requests";
import { getDb } from "@/server/db";
import { audit } from "@/server/trust";

/** Admin download: a copy of everything held for a confirmed data request. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const { id } = await params;
  const r = await getDb().dataRequest.findUnique({ where: { id } });
  if (!r || r.status === "PENDING_CODE") return new Response("Not found", { status: 404 });
  const data = await exportData(r.email);
  await audit("data.exported", r.reference, { userId: admin.id });
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "content-type": "application/json",
      "content-disposition": `attachment; filename="kobacart-data-${r.reference}.json"`,
      "cache-control": "no-store",
    },
  });
}
