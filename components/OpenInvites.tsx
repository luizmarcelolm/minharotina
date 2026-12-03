import { formatDateTime } from "@/lib/format";
import { revokeInviteAction } from "@/server/actions/invites";
import { listOpenInvites } from "@/server/invites";

export async function OpenInvites({ creatorId }: { creatorId: string }) {
  const open = await listOpenInvites(creatorId);
  if (open.length === 0) return null;
  return (
    <section className="card space-y-3">
      <h2 className="text-xl font-semibold">Convites abertos</h2>
      {open.map((item) => (
        <form key={item.id} action={revokeInviteAction} className="flex items-center rounded-xl bg-slate-800 p-3 justify-between gap-3">
          <input type="hidden" name="id" value={item.id} />
          <span className="text-base">
            {item.role === "admin" ? "Admin" : `Filho: ${item.childName ?? "—"}`} · expira em {formatDateTime(item.expiresAt)}
          </span>
          <button type="submit" className="btn btn-danger !w-auto">
            Cancelar
          </button>
        </form>
      ))}
    </section>
  );
}
