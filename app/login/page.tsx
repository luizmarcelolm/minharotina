import { redirect } from "next/navigation";
import { LoginForm } from "@/components/LoginForm";
import { getCurrentUser } from "@/server/session";

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/hoje");
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-8 p-6">
      <h1 className="text-center text-4xl font-bold">Minha Rotina</h1>
      <LoginForm />
    </main>
  );
}
