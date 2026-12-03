import { AchievementsView } from "@/components/AchievementsView";
import { AutoRefresh } from "@/components/AutoRefresh";
import { ChildChooser } from "@/components/ChildChooser";
import { RankingToggle } from "@/components/RankingToggle";
import { pickChild } from "@/lib/tasks";
import { loadAchievements, loadChildrenBoard, loadRanking } from "@/server/achievements";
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
        <AchievementsView view={view} ranking={ranking} childId={user.id} board={[]} isAdmin={false} />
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
  const [view, ranking, board] = await Promise.all([
    loadAchievements(child.id),
    loadRanking(child.id),
    loadChildrenBoard(children.map((c) => c.id)),
  ]);
  return (
    <>
      <AutoRefresh seconds={20} />
      <h1 className="text-3xl font-bold">Conquistas</h1>
      <ChildChooser options={children} selectedId={child.id} basePath="/conquistas" />
      <p className="text-slate-400">Conquistas de {child.name}</p>
      <RankingToggle childId={child.id} childName={child.name} enabled={child.rankingVisible} />
      <AchievementsView view={view} ranking={ranking} childId={child.id} board={board} isAdmin />
    </>
  );
}
