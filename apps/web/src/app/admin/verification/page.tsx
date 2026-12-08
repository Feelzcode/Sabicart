import { getDb } from "@/server/db";
import { Box, PageTitle, StatusBadge } from "../ui";

export default async function Verification() {
  const held = await getDb().store.findMany({
    where: { OR: [{ payoutsHeld: true }, { status: "DEACTIVATED" }] },
    orderBy: { updatedAt: "desc" },
    select: { id: true, name: true, status: true, payoutsHeld: true, owner: { select: { email: true } } },
  });
  return (
    <>
      <PageTitle>Verification</PageTitle>
      <Box title="Held and suspended stores">
        {held.length ? (
          <ul className="grid gap-2">
            {held.map((s) => (
              <li key={s.id}>
                <a
                  href={`/admin/stores/${s.id}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line px-3 py-2.5 hover:border-slate-400"
                >
                  <span>
                    <b className="text-sm">{s.name}</b>
                    <small className="block text-muted">{s.owner.email}</small>
                  </span>
                  <StatusBadge status={s.status} held={s.payoutsHeld} />
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">All clear. Nothing is held.</p>
        )}
      </Box>
      <Box title="ID and business checks">
        <p className="text-sm text-muted">
          BVN, NIN, selfie and CAC checks, with automatic risk flags, arrive with payments (step 5). Each case
          will show its checks and Approve / Keep held / Reject, like the preview.
        </p>
      </Box>
    </>
  );
}
