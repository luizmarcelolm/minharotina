import { DeleteUserButton } from "@/components/DeleteUserButton";
import { InviteBox } from "@/components/InviteBox";
import { ProfileSettings } from "@/components/ProfileSettings";
import { OpenInvites } from "@/components/OpenInvites";
import { SignOutButton } from "@/components/SignOutButton";
import { getPhotoVersion } from "@/server/photo";
import { requirePageUser } from "@/server/session";
import { listChildren } from "@/server/tasks";
import { listDeletableUsers } from "@/server/users";

export default async function PerfilPage({ searchParams }: { searchParams: Promise<{ filho?: string }> }) {
  const user = await requirePageUser();
  const photoVersion = await getPhotoVersion(user.id);
  if (user.role === "user") {
    return (
      <>
        <h1 className="text-3xl font-bold">Perfil</h1>
        <ProfileSettings name={user.name} photoVersion={photoVersion} />
        <SignOutButton />
      </>
    );
  }

  const { filho } = await searchParams;
  const pendingChildren = (await listChildren(user)).filter((child) => child.pending);
  const users = await listDeletableUsers(user);
  const roleLabel = { superadmin: "Superadmin", admin: "Admin", user: "Usuário" } as const;
  return (
    <>
      <h1 className="text-3xl font-bold">Perfil</h1>
      <ProfileSettings name={user.name} photoVersion={photoVersion} />
      <section className="card">
        <InviteBox viewer={user.role} pendingChildren={pendingChildren} defaultChildId={filho} />
      </section>
      <OpenInvites creatorId={user.id} />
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
