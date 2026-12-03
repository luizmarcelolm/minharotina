"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { PasswordInput } from "./PasswordInput";
import { authClient } from "./auth-client";

export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    const { error: failure } = await authClient.signIn.email({
      email: String(data.get("email") ?? "").trim(),
      password: String(data.get("password") ?? ""),
    });
    if (failure) {
      if (failure.status === 403) setError("Conta bloqueada.");
      else if (failure.status === 429) setError("Muitas tentativas. Espere um pouco e tente de novo.");
      else setError("E-mail ou senha incorretos.");
      setBusy(false);
      return;
    }
    router.replace("/hoje");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <label className="block space-y-1">
        <span>E-mail</span>
        <input name="email" type="email" autoComplete="email" required className="field" />
      </label>
      <label className="block space-y-1">
        <span>Senha</span>
        <PasswordInput name="password" autoComplete="current-password" required />
      </label>
      {error && (
        <p role="alert" className="text-red-300">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy} className="btn btn-primary">
        {busy ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
