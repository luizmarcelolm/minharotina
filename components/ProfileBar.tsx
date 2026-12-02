"use client";

import { useActionState, useState, useTransition } from "react";
import { initialOf } from "@/lib/photo";
import {
  updateNameAction,
  uploadPhotoAction,
  type ProfileFormState,
} from "@/server/actions/profile";
import { resizeToJpeg } from "./resize-image";
import { SignOutButton } from "./SignOutButton";

type Props = { name: string; photoVersion: number | null };

function Avatar({ name, photoVersion }: Props) {
  const [broken, setBroken] = useState(false);
  if (photoVersion !== null && !broken) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={`/api/foto?v=${photoVersion}`}
        alt=""
        onError={() => setBroken(true)}
        className="size-10 rounded-full object-cover"
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className="flex size-10 items-center justify-center rounded-full bg-amber-500 text-lg font-bold text-slate-950"
    >
      {initialOf(name)}
    </span>
  );
}

export function ProfileBar({ name, photoVersion }: Props) {
  const [open, setOpen] = useState(false);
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
    <header className="relative px-4 py-2">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label="Abrir perfil"
        className="flex min-h-12 items-center gap-3"
      >
        <Avatar name={name} photoVersion={photoVersion} />
        <span className="text-lg font-semibold">{name}</span>
      </button>

      {open && (
        <div className="card absolute inset-x-4 top-14 z-10 space-y-4 border border-slate-700 shadow-xl">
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
        </div>
      )}
    </header>
  );
}
