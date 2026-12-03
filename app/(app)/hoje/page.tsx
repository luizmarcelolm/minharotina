import { AutoRefresh } from "@/components/AutoRefresh";
import { ChildChooser } from "@/components/ChildChooser";
import { DayList } from "@/components/DayList";
import { PeriodTabs } from "@/components/PeriodTabs";
import { ProgressView } from "@/components/ProgressView";
import type { Period } from "@/lib/progress";
import { pickChild } from "@/lib/tasks";
import { dateInSaoPaulo } from "@/lib/week";
import { getDay } from "@/server/day";
import { loadProgress } from "@/server/progress";
import { requirePageUser } from "@/server/session";
import { listChildren } from "@/server/tasks";

const PERIODS: Period[] = ["dia", "semana", "mes"];

export default async function HojePage({
  searchParams,
}: {
  searchParams: Promise<{ filho?: string; periodo?: string }>;
}) {
  const user = await requirePageUser();

  // O filho vê o próprio dia.
  if (user.role === "user") {
    const items = await getDay(user.id, dateInSaoPaulo(new Date()));
    return (
      <>
        <AutoRefresh />
        <h1 className="text-3xl font-bold">Hoje</h1>
        <DayList items={items} />
      </>
    );
  }

  // Admin e superadmin acompanham os filhos que podem ver (a lista já vem filtrada no servidor).
  const { filho, periodo } = await searchParams;
  const children = await listChildren(user, { onlyWithAccount: true });
  const child = pickChild(children, filho);
  if (!child) {
    return (
      <>
        <h1 className="text-3xl font-bold">Hoje</h1>
        <p className="card">Convide um usuário em Perfil para acompanhar a rotina.</p>
      </>
    );
  }
  const period = PERIODS.find((p) => p === periodo) ?? "dia";
  const view = await loadProgress(child.id, period);

  return (
    <>
      <AutoRefresh />
      <h1 className="text-3xl font-bold">Hoje</h1>
      <ChildChooser options={children} selectedId={child.id} basePath="/hoje" keep={{ periodo: period }} />
      <p className="text-slate-400">Rotina de {child.name}</p>
      <PeriodTabs period={period} childId={child.id} />
      <ProgressView view={view} />
    </>
  );
}
