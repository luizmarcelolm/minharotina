import { BottomNav } from "@/components/BottomNav";
import { ProfileBar } from "@/components/ProfileBar";
import { navFor } from "@/lib/permissions";
import { getPhotoVersion } from "@/server/photo";
import { requirePageUser } from "@/server/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageUser();
  const items = navFor(user.role);
  const photoVersion = await getPhotoVersion(user.id);

  return (
    <div className="mx-auto min-h-dvh max-w-md pb-20">
      <ProfileBar name={user.name} photoVersion={photoVersion} />
      <main className="space-y-4 px-4 py-2">{children}</main>
      <BottomNav items={items} />
    </div>
  );
}
