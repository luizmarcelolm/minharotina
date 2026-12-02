import { DeleteUserButton } from "@/components/DeleteUserButton";
import { InviteBox } from "@/components/InviteBox";
import { OpenInvites } from "@/components/OpenInvites";
import { requirePageUser } from "@/server/session";
import { listDeletableUsers } from "@/server/users";

export default async function PerfilPage() {
  const user = await requirePageUser();
  if (user.role === "user") return <h1 className="text-3xl font-bold">Perfil</h1>;

  const users = await listDeletableUsers(user);
  return (
    <>
      <h1 className="text-3xl font-bold">Perfil</h1>
      <InviteBox role="user" label="Convidar usuário" />
      <OpenInvites creatorId={user.id} />
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Usuários</h2>
        {users.length === 0 ? (
          <p className="text-slate-400">Nenhum usuário ainda.</p>
        ) : (
          <ul className="space-y-3">
            {users.map((u) => (
              <li key={u.id} data-user={u.id} className="card space-y-3">
                <div>
                  <p className="font-semibold">{u.name}</p>
                  <p className="text-sm text-slate-400">{u.email}</p>
                </div>
                <DeleteUserButton userId={u.id} name={u.name} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
