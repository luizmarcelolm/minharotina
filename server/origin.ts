import { headers } from "next/headers";

/** Endereço público do app, para montar o link do convite. */
export async function appOrigin(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (host) {
    const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
    return `${proto}://${host}`;
  }
  return process.env.BETTER_AUTH_URL ?? "http://localhost:3000";
}
