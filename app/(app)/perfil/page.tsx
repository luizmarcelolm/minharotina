import Link from "next/link";
import { AdminAccessForm } from "@/components/AdminAccessForm";
import { DeleteUserButton } from "@/components/DeleteUserButton";
import { InviteBox } from "@/components/InviteBox";
import { OpenInvites } from "@/components/OpenInvites";
import { SignOutButton } from "@/components/SignOutButton";
import { requirePageUser } from "@/server/session";
import { listCoAdmins } from "@/server/access";
import { listChildren } from "@/server/tasks";
import { listDeletableUsers } from "@/server/users";

export default async function PerfilPage({ searchParams }: { searchParams: Promise<{ filho?: string }> }) {
  const user = await requirePageUser();
  if (user.role === "user") {
    return (
      <>
        <SignOutButton />
      </>
    );
  }

  const { filho } = await searchParams;
  const [familyChildren, coAdmins] = await Promise.all([listChildren(user), listCoAdmins(user)]);
  const pendingChildren = familyChildren.filter((child) => child.pending);
  const users = await listDeletableUsers(user);
  const roleLabel = { superadmin: "Superadmin", admin: "Admin", user: "Usuário" } as const;
  return (
    <>
      {user.role === "superadmin" && (
        <Link href="/sistema" className="card flex min-h-14 items-center justify-between font-semibold">
          Sistema
          <span aria-hidden="true" className="text-slate-500">
            ›
          </span>
        </Link>
      )}
      <section className="card">
        <InviteBox
          viewer={user.role}
          pendingChildren={pendingChildren}
          familyChildren={familyChildren
            .filter((c) => user.role !== "superadmin" || !c.groupId)
            .map((c) => ({ id: c.id, name: c.name }))}
          defaultChildId={filho}
        />
      </section>
      <OpenInvites creatorId={user.id} />
      {coAdmins.length > 0 && (
        <section className="card space-y-3">
          <h2 className="text-xl font-semibold">Admins da família</h2>
          <ul className="space-y-3">
            {coAdmins.map((admin) => (
              <li key={admin.id} data-admin={admin.id} className="space-y-3 rounded-xl bg-slate-800 p-3">
                <p className="font-semibold">{admin.name}</p>
                <AdminAccessForm
                  adminId={admin.id}
                  adminName={admin.name}
                  kids={familyChildren.map((c) => ({ id: c.id, name: c.name }))}
                  selected={admin.childIds}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="card space-y-3">
        <h2 className="text-xl font-semibold">{user.role === "superadmin" ? "Contas" : "Usuários"}</h2>
        {users.length === 0 ? (
          <p className="text-slate-400">Nenhum usuário ainda.</p>
        ) : (
          <ul className="space-y-3">
            {users.map((u) => (
              <li key={u.id} data-user={u.id} className="space-y-3 rounded-xl bg-slate-800 p-3">
                <div>
                  <p className="font-semibold">
                    {u.name} <span className="ml-1 text-sm font-normal text-slate-400">· {roleLabel[u.role]}</span>
                  </p>
                  <p className="text-sm text-slate-400">{u.pending ? "Aguardando cadastro" : u.email}</p>
                </div>
                <DeleteUserButton userId={u.id} name={u.name} dependents={u.dependents} />
              </li>
            ))}
          </ul>
        )}
      </section>
      <SignOutButton />
    </>
  );
}
