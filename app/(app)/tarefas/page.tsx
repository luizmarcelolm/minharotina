import { ChildChooser } from "@/components/ChildChooser";
import { TaskForm } from "@/components/TaskForm";
import { TaskList } from "@/components/TaskList";
import { pickChild } from "@/lib/tasks";
import { requirePageUser } from "@/server/session";
import { listChildren, listTasks } from "@/server/tasks";

export default async function TarefasPage({ searchParams }: { searchParams: Promise<{ filho?: string }> }) {
  const user = await requirePageUser(["admin", "superadmin"]);
  const children = await listChildren(user);
  const { filho } = await searchParams;
  const child = pickChild(children, filho);

  if (!child) {
    return (
      <>
        <h1 className="text-3xl font-bold">Tarefas</h1>
        <p className="card">Convide um usuário em Perfil para criar tarefas.</p>
      </>
    );
  }

  const tasks = await listTasks(child.id);

  return (
    <>
      <h1 className="text-3xl font-bold">Tarefas</h1>
      <ChildChooser options={children} selectedId={child.id} basePath="/tarefas" />
      <p className="text-slate-400">Tarefas de {child.name}</p>
      <section className="card space-y-3">
        <h2 className="text-xl font-semibold">Nova tarefa</h2>
        <TaskForm childId={child.id} submitLabel="Adicionar tarefa" />
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Tarefas</h2>
        <TaskList tasks={tasks} />
      </section>
    </>
  );
}
