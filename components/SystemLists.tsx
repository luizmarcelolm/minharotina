import { formatDateTime } from "@/lib/format";
import { setBlockedAction, setResolvedAction } from "@/server/actions/system";

type AdminRow = { id: string; name: string; email: string; status: "active" | "blocked" };

export function AdminList({ admins }: { admins: AdminRow[] }) {
  if (admins.length === 0) return <p className="text-slate-400">Nenhum admin ainda.</p>;
  return (
    <ul className="space-y-2">
      {admins.map((admin) => {
        const blocked = admin.status === "blocked";
        return (
          <li key={admin.id} className="card space-y-2">
            <p className="font-semibold">{admin.name}</p>
            <p className="text-sm text-slate-400">{admin.email}</p>
            <form action={setBlockedAction}>
              <input type="hidden" name="id" value={admin.id} />
              <input type="hidden" name="blocked" value={blocked ? "0" : "1"} />
              <button type="submit" className={`btn ${blocked ? "btn-secondary" : "btn-danger"}`}>
                {blocked ? "Desbloquear" : "Bloquear"}
              </button>
            </form>
          </li>
        );
      })}
    </ul>
  );
}

type ErrorRow = {
  id: string;
  route: string;
  message: string;
  count: number;
  lastSeenAt: Date;
  resolved: boolean;
};

export function ErrorList({ errors }: { errors: ErrorRow[] }) {
  if (errors.length === 0) return <p className="text-slate-400">Nenhum erro registrado.</p>;
  return (
    <ul className="space-y-2">
      {errors.map((e) => (
        <li key={e.id} className="card space-y-2">
          <p className="text-sm text-slate-400">
            {e.resolved ? "Resolvido" : "Aberto"} · {e.count}x · {formatDateTime(e.lastSeenAt)}
          </p>
          <p className="break-words font-semibold">{e.message}</p>
          <p className="break-all text-sm text-slate-400">{e.route}</p>
          <form action={setResolvedAction}>
            <input type="hidden" name="id" value={e.id} />
            <input type="hidden" name="resolved" value={e.resolved ? "0" : "1"} />
            <button type="submit" className="btn btn-secondary">
              {e.resolved ? "Reabrir" : "Marcar como resolvido"}
            </button>
          </form>
        </li>
      ))}
    </ul>
  );
}
