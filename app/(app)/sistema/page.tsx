import { InviteBox } from "@/components/InviteBox";
import { OpenInvites } from "@/components/OpenInvites";
import { AdminList, ErrorList } from "@/components/SystemLists";
import { formatDateTime } from "@/lib/format";
import { listErrors, purgeOldErrors } from "@/server/errors";
import { requirePageUser } from "@/server/session";
import { listAdmins, systemStats } from "@/server/system";

export default async function SistemaPage() {
  const user = await requirePageUser(["superadmin"]);
  await purgeOldErrors();
  const [stats, errors, admins] = await Promise.all([systemStats(), listErrors(), listAdmins()]);

  return (
    <>
      <h1 className="text-3xl font-bold">Sistema</h1>
      <section className="grid grid-cols-2 gap-3">
        <div className="card">
          <p className="text-sm text-slate-400">Contas ativas</p>
          <p className="text-3xl font-bold">{stats.activeAccounts}</p>
        </div>
        <div className="card">
          <p className="text-sm text-slate-400">Erros abertos</p>
          <p className="text-3xl font-bold">{stats.openErrors}</p>
        </div>
        <div className="card col-span-2">
          <p className="text-sm text-slate-400">Última gravação bem-sucedida</p>
          <p className="text-lg font-semibold">{formatDateTime(stats.lastWrite)}</p>
        </div>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Admins</h2>
        <InviteBox role="admin" label="Convidar admin" />
        <OpenInvites creatorId={user.id} />
        <AdminList admins={admins} />
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Erros</h2>
        <ErrorList errors={errors} />
      </section>
    </>
  );
}
