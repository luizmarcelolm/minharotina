"use client";

import { useRouter } from "next/navigation";
import { authClient } from "./auth-client";

export function SignOutButton() {
  const router = useRouter();
  async function signOut() {
    await authClient.signOut();
    router.replace("/login");
    router.refresh();
  }
  return (
    <button type="button" onClick={signOut} className="min-h-12 px-3 text-base text-slate-300">
      Sair
    </button>
  );
}
