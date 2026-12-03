"use client";

import { usePathname } from "next/navigation";
import { useActionState, useRef, useState, useTransition } from "react";
import { initialOf } from "@/lib/photo";
import { updateNameAction, uploadPhotoAction, type ProfileFormState } from "@/server/actions/profile";
import { resizeToJpeg } from "./resize-image";

type Props = { name: string; photoVersion: number | null };

export function Avatar({ name, photoVersion, size = "size-10" }: Props & { size?: string }) {
  if (photoVersion !== null) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={`/api/foto?v=${photoVersion}`} alt="" className={`${size} rounded-full object-cover`} />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`${size} flex items-center justify-center rounded-full bg-blue-600 font-bold text-white ${
        size === "size-10" ? "text-lg" : size === "size-32" ? "text-6xl" : "text-4xl"
      }`}
    >
      {initialOf(name)}
    </span>
  );
}

/** Topo da tela: foto e nome. Tocar em qualquer um abre o modal de editar o perfil. */
export function ProfileBar({ name, photoVersion }: Props) {
  const big = usePathname() === "/perfil";
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [photoMessage, setPhotoMessage] = useState("");
  const [uploading, startUpload] = useTransition();
  const [nameState, nameAction, namePending] = useActionState<ProfileFormState, FormData>(updateNameAction, {});

  function openModal() {
    setPhotoMessage("");
    setOpen(true);
    dialogRef.current?.showModal();
  }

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
    <header className={big ? "px-4 pt-6 pb-2" : "px-4 py-2"}>
      {big ? (
        <button
          type="button"
          onClick={openModal}
          aria-label="Editar perfil"
          aria-haspopup="dialog"
          className="mx-auto flex w-full flex-col items-center gap-3 rounded-2xl py-2 active:bg-slate-900"
        >
          <Avatar name={name} photoVersion={photoVersion} size="size-32" />
          <span className="text-2xl font-bold break-words">{name}</span>
          <span className="text-sm text-slate-500">Toque para editar</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={openModal}
          aria-label="Editar perfil"
          aria-haspopup="dialog"
          className="-mx-2 flex min-h-12 items-center gap-3 rounded-xl px-2 active:bg-slate-900"
        >
          <Avatar name={name} photoVersion={photoVersion} />
          <span className="text-lg font-semibold">{name}</span>
        </button>
      )}

      <dialog
        ref={dialogRef}
        aria-label="Editar perfil"
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target === dialogRef.current) dialogRef.current?.close();
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-3xl border border-slate-800 bg-slate-900 p-0 text-slate-100 shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-sm"
      >
        {open && (
          <div className="space-y-6 p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">Editar perfil</h2>
              <button
                type="button"
                onClick={() => dialogRef.current?.close()}
                aria-label="Fechar"
                className="flex size-10 items-center justify-center rounded-full text-slate-400 active:bg-slate-800"
              >
                <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>

            <div className="flex flex-col items-center gap-3">
              <label className="relative cursor-pointer">
                <Avatar name={name} photoVersion={photoVersion} size="size-28" />
                <span
                  aria-hidden="true"
                  className="absolute right-0 bottom-0 flex size-9 items-center justify-center rounded-full border-2 border-slate-900 bg-blue-600 text-white"
                >
                  <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
                    <circle cx="12" cy="13" r="3.5" />
                  </svg>
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={onPhotoChosen}
                  disabled={uploading}
                  aria-label="Escolher foto"
                  className="sr-only"
                />
              </label>
              <p role="status" className={`text-sm ${photoMessage && photoMessage !== "Foto atualizada." ? "text-red-300" : "text-slate-400"}`}>
                {uploading ? "Enviando…" : photoMessage || "Toque na foto para trocar"}
              </p>
            </div>

            <form action={nameAction} className="space-y-3">
              <label className="block space-y-1">
                <span className="text-sm text-slate-400">Trocar nome</span>
                <input name="name" defaultValue={name} required maxLength={80} className="field" />
              </label>
              {nameState.error && (
                <p role="alert" className="text-red-300">
                  {nameState.error}
                </p>
              )}
              {nameState.saved && <p className="text-green-400">Nome atualizado.</p>}
              <button type="submit" disabled={namePending} className="btn btn-primary">
                {namePending ? "Salvando…" : "Salvar nome"}
              </button>
            </form>
          </div>
        )}
      </dialog>
    </header>
  );
}
