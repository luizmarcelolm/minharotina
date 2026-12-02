import { requirePageUser } from "@/server/session";

export default async function HojePage() {
  const user = await requirePageUser();
  return (
    <>
      <h1 className="text-3xl font-bold">Hoje</h1>
      <p className="card">{user.role === "user" ? "Nada para hoje." : "O acompanhamento chega nas próximas etapas."}</p>
    </>
  );
}
