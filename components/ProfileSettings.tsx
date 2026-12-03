"use client";

import { useActionState, useState, useTransition } from "react";
import { updateNameAction, uploadPhotoAction, type ProfileFormState } from "@/server/actions/profile";
import { resizeToJpeg } from "./resize-image";
import { SignOutButton } from "./SignOutButton";

/** Trocar nome, trocar foto e sair. Fica na tela Perfil de todo mundo. */
export function ProfileSettings({ name }: { name: string }) {
  const [photoMessage, setPhotoMessage] = useState("");
  const [uploading, startUpload] = useTransition();
  const [nameState, nameAction, namePending] = useActionState<ProfileFormState, FormData>(
    updateNameAction,
    {},
  );

  function onPhotoChosen(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setPhotoMessage("");
    startUpload(async () => {
      try {
        const data = new FormData();
        data.set("photo", await resizeToJpeg(file), "foto.jpg");
        const result = await uploadPhotoAction(data);
        setPhotoMessage(result.error ?? "Foto atualizada.");
      } catch {
        setPhotoMessage("Não foi possível ler esta imagem.");
      }
    });
  }

  return (
    <section className="card space-y-4">
      <form action={nameAction} className="space-y-2">
        <label className="block space-y-1">
          <span>Trocar nome</span>
          <input name="name" defaultValue={name} required maxLength={80} className="field" />
        </label>
        {nameState.error && (
          <p role="alert" className="text-red-300">
            {nameState.error}
          </p>
        )}
        {nameState.saved && <p className="text-green-300">Nome atualizado.</p>}
        <button type="submit" disabled={namePending} className="btn btn-secondary">
          Salvar nome
        </button>
      </form>

      <div className="space-y-2">
        <label className="btn btn-secondary">
          {uploading ? "Enviando…" : "Trocar foto"}
          <input
            type="file"
            accept="image/*"
            onChange={onPhotoChosen}
            disabled={uploading}
            aria-label="Escolher foto"
            className="sr-only"
          />
        </label>
        {photoMessage && <p role="status">{photoMessage}</p>}
      </div>

      <SignOutButton />
    </section>
  );
}
