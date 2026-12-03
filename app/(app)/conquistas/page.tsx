import { AchievementsView } from "@/components/AchievementsView";
import { AutoRefresh } from "@/components/AutoRefresh";
import { ChildChooser } from "@/components/ChildChooser";
import { pickChild } from "@/lib/tasks";
import { loadAchievements, loadRanking } from "@/server/achievements";
import { requirePageUser } from "@/server/session";
import { listChildren } from "@/server/tasks";

export default async function ConquistasPage({ searchParams }: { searchParams: Promise<{ filho?: string }> }) {
  const user = await requirePageUser();

  // O filho vê as próprias conquistas e o ranking da família.
  if (user.role === "user") {
    const [view, ranking] = await Promise.all([loadAchievements(user.id), loadRanking(user.id)]);
    return (
      <>
        <AutoRefresh seconds={20} />
        <h1 className="text-3xl font-bold">Conquistas</h1>
        <AchievementsView view={view} ranking={ranking} childId={user.id} childName={user.name} isAdmin={false} />
      </>
    );
  }

  // Admin e superadmin acompanham cada filho com conta.
  const { filho } = await searchParams;
  const children = await listChildren(user, { onlyWithAccount: true });
  const child = pickChild(children, filho);
  if (!child) {
    return (
      <>
        <h1 className="text-3xl font-bold">Conquistas</h1>
        <p className="card">Convide um filho em Perfil para acompanhar as conquistas.</p>
      </>
    );
  }
  const [view, ranking] = await Promise.all([loadAchievements(child.id), loadRanking(child.id)]);
  return (
    <>
      <AutoRefresh seconds={20} />
      <h1 className="text-3xl font-bold">Conquistas</h1>
      <ChildChooser options={children} selectedId={child.id} basePath="/conquistas" />
      <p className="text-slate-400">Conquistas de {child.name}</p>
      <AchievementsView view={view} ranking={ranking} childId={child.id} childName={child.name} isAdmin />
    </>
  );
}
