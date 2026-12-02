"use client";

import { useEffect } from "react";
import { reportClientErrorAction } from "@/server/actions/system";

export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => {
    void reportClientErrorAction({
      message: error.message,
      stack: error.stack,
      route: window.location.pathname,
    });
  }, [error]);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 p-6 text-center">
      <p>Algo deu errado. Tente de novo.</p>
      <button type="button" onClick={reset} className="btn btn-primary">
        Tentar de novo
      </button>
    </main>
  );
}
