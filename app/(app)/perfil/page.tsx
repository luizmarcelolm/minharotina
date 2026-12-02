import { InviteBox } from "@/components/InviteBox";
import { OpenInvites } from "@/components/OpenInvites";
import { requirePageUser } from "@/server/session";

export default async function PerfilPage() {
  const user = await requirePageUser();
  return (
    <>
      <h1 className="text-3xl font-bold">Perfil</h1>
      {(user.role === "admin" || user.role === "superadmin") && (
        <>
          <InviteBox role="user" label="Convidar usuário" />
          <OpenInvites creatorId={user.id} />
        </>
      )}
    </>
  );
}
