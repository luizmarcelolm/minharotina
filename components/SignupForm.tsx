"use client";

import { useActionState } from "react";
import { signupAction, type SignupFormState } from "@/server/actions/signup";

export function SignupForm({ token, defaultName = "" }: { token: string; defaultName?: string }) {
  const [state, action, pending] = useActionState<SignupFormState, FormData>(
    signupAction.bind(null, token),
    {},
  );

  return (
    <form action={action} className="space-y-4">
      <label className="block space-y-1">
        <span>Nome</span>
        <input name="name" defaultValue={defaultName} autoComplete="name" required maxLength={80} className="field" />
      </label>
      <label className="block space-y-1">
        <span>E-mail</span>
        <input name="email" type="email" autoComplete="email" required className="field" />
      </label>
      <label className="block space-y-1">
        <span>Senha (mínimo 8 caracteres)</span>
        <input
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          className="field"
        />
      </label>
      {state.error && (
        <p role="alert" className="text-red-300">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn btn-primary">
        {pending ? "Criando…" : "Criar conta"}
      </button>
    </form>
  );
}
