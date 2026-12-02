import { requirePageUser } from "@/server/session";

export default async function TarefasPage() {
  await requirePageUser(["admin", "superadmin"]);
  return (
    <>
      <h1 className="text-3xl font-bold">Tarefas</h1>
      <p className="card">As tarefas chegam nas próximas etapas.</p>
    </>
  );
}
