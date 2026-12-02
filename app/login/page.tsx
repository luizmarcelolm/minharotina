import Image from "next/image";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/LoginForm";
import { getCurrentUser } from "@/server/session";

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/hoje");
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 p-6">
      <h1 className="flex justify-center">
        <Image src="/logo.png" alt="Minha Rotina" width={1254} height={1254} priority sizes="240px" className="w-60" />
      </h1>
      <LoginForm />
    </main>
  );
}
