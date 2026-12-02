import { BottomNav } from "@/components/BottomNav";
import { SignOutButton } from "@/components/SignOutButton";
import { navFor } from "@/lib/permissions";
import { requirePageUser } from "@/server/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageUser();
  const items = navFor(user.role);

  return (
    <div className="mx-auto min-h-dvh max-w-md pb-20">
      <header className="flex items-center justify-between px-4 py-2">
        <span className="font-semibold">{user.name}</span>
        <SignOutButton />
      </header>
      <main className="space-y-4 px-4 py-2">{children}</main>
      <BottomNav items={items} />
    </div>
  );
}
