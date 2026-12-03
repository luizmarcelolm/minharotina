import { idSchema } from "@/lib/schemas";
import { getOwnPhoto, getParticipantPhoto } from "@/server/photo";
import { getCurrentUser } from "@/server/session";
import { canManageChild } from "@/server/tasks";

/**
 * Foto de um filho da lista de conquistas. Exige login e só serve quem participa da lista
 * (ou, para o admin, o filho que ele gerencia): qualquer outro id dá 404.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const current = await getCurrentUser();
  if (!current) return new Response(null, { status: 401 });
  const id = idSchema.safeParse((await params).id);
  if (!id.success) return new Response(null, { status: 404 });
  let photo = await getParticipantPhoto(id.data);
  // O admin vê a foto dos filhos que gerencia, estejam ou não na lista.
  if (!photo && (current.role === "admin" || current.role === "superadmin") && (await canManageChild(current, id.data))) {
    photo = await getOwnPhoto(id.data);
  }
  if (!photo) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(photo.bytes), {
    headers: {
      "Content-Type": photo.contentType,
      // A URL leva a versão da foto (?v=), então pode ficar guardada no navegador de quem pediu.
      "Cache-Control": "private, max-age=86400",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
