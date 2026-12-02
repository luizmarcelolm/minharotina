import { getOwnPhoto } from "@/server/photo";
import { getCurrentUser } from "@/server/session";

/** Devolve a foto de quem está logado. Não aceita id: ninguém lê a foto de outro. */
export async function GET() {
  const current = await getCurrentUser();
  if (!current) return new Response(null, { status: 401 });
  const photo = await getOwnPhoto(current.id);
  if (!photo) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(photo.bytes), {
    headers: {
      "Content-Type": photo.contentType,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
