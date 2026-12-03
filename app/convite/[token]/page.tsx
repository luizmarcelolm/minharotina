import { SignupForm } from "@/components/SignupForm";
import { INVALID_INVITE_MESSAGE } from "@/lib/invite";
import { inviteInfo } from "@/server/invites";

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { state, childName } = await inviteInfo(token);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-8 p-6">
      <h1 className="text-center text-4xl font-bold">Minha Rotina</h1>
      {state === "valid" ? (
        <>
          {childName && <p className="text-center text-slate-300">Cadastro de {childName}</p>}
          <SignupForm token={token} defaultName={childName ?? ""} />
        </>
      ) : (
        <p role="alert" className="card text-center">
          {INVALID_INVITE_MESSAGE}
        </p>
      )}
    </main>
  );
}
