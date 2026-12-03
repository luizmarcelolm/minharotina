import Link from "next/link";
import { Suspense } from "react";
import { ChildChooser } from "@/components/ChildChooser";
import { DuplicateChildForm, NewChildForm } from "@/components/ChildForms";
import { TaskListSkeleton } from "@/components/Skeleton";
import { TaskForm } from "@/components/TaskForm";
import { TaskList } from "@/components/TaskList";
import { pickChild } from "@/lib/tasks";
import { requirePageUser } from "@/server/session";
import { listChildren, listTasks } from "@/server/tasks";

/** A lista de tarefas do filho. Fica à parte para a tela mostrar o esqueleto ao trocar de filho. */
async function ChildTasks({ childId }: { childId: string }) {
  return <TaskList tasks={await listTasks(childId)} />;
}

export default async function TarefasPage({ searchParams }: { searchParams: Promise<{ filho?: string }> }) {
  const user = await requirePageUser(["admin", "superadmin"]);
  const children = await listChildren(user);
  const { filho } = await searchParams;
  const child = pickChild(children, filho);

  if (!child) {
    return (
      <>
        <h1 className="text-3xl font-bold">Tarefas</h1>
        <p className="text-slate-400">Comece criando o seu filho. Depois monte as tarefas dele e, por fim, gere o link de cadastro em Perfil.</p>
        <section className="card space-y-3">
          <h2 className="text-xl font-semibold">Novo filho</h2>
          <NewChildForm />
        </section>
      </>
    );
  }

  return (
    <>
      <h1 className="text-3xl font-bold">Tarefas</h1>
      <ChildChooser options={children} selectedId={child.id} basePath="/tarefas" />
      <p className="text-slate-400">Tarefas de {child.name}</p>
      {child.pending && (
        <p className="card">
          {child.name} ainda não tem conta.{" "}
          <Link href={`/perfil?filho=${child.id}`} className="font-semibold text-blue-400 underline">
            Gerar o link de cadastro
          </Link>{" "}
          quando as tarefas estiverem prontas.
        </p>
      )}
      <section className="card space-y-3">
        <h2 className="text-xl font-semibold">Nova tarefa</h2>
        <TaskForm key={child.id} childId={child.id} submitLabel="Adicionar tarefa" />
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Tarefas</h2>
        <Suspense key={child.id} fallback={<TaskListSkeleton />}>
          <ChildTasks childId={child.id} />
        </Suspense>
      </section>
      <section className="card space-y-3">
        <h2 className="text-xl font-semibold">Duplicar para outro filho</h2>
        <DuplicateChildForm sourceId={child.id} sourceName={child.name} />
      </section>
      <details className="card">
        <summary className="flex min-h-12 cursor-pointer items-center text-xl font-semibold">Adicionar outro filho</summary>
        <div className="mt-3">
          <NewChildForm />
        </div>
      </details>
    </>
  );
}
