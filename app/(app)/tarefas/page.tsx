import Link from "next/link";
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
      {children.length > 1 && (
        <nav aria-label="Escolher filho" className="flex flex-wrap gap-2">
          {children.map((c) => (
            <Link
              key={c.id}
              href={`/tarefas?filho=${c.id}`}
              aria-current={c.id === child.id ? "page" : undefined}
              className={`flex min-h-12 items-center rounded-xl px-4 font-semibold ${
                c.id === child.id ? "bg-amber-500 text-slate-950" : "bg-slate-800 text-slate-300"
              }`}
            >
              {c.name}
            </Link>
          ))}
        </nav>
      )}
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
