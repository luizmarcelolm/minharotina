import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { canLogin, isRole, type Role } from "../lib/permissions";
import { accessIdsFor } from "./access";
import { auth } from "./auth";

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  role: Role;
  /** Família do admin (admins da mesma família veem os mesmos filhos). */
  groupId: string | null;
  /** Filhos que este admin foi autorizado a ver (null: a família toda). */
  accessIds: string[] | null;
};

/**
 * Lê a sessão e confere papel e bloqueio no banco a cada pedido. O `cache` do React
 * faz layout e página dividirem a mesma leitura, em vez de repeti-la.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  const u = session.user as typeof session.user & { role?: unknown; status?: unknown; groupId?: unknown };
  if (!isRole(u.role) || typeof u.status !== "string" || !canLogin(u.status)) return null;
  const groupId = typeof u.groupId === "string" ? u.groupId : null;
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    groupId,
    accessIds: await accessIdsFor({ id: u.id, role: u.role, groupId }),
  };
});

/** Para telas: sem sessão vai para o login; papel errado volta para o início. */
export async function requirePageUser(roles?: Role[]): Promise<CurrentUser> {
  const current = await getCurrentUser();
  if (!current) redirect("/login");
  if (roles && !roles.includes(current.role)) redirect("/hoje");
  return current;
}

export class ForbiddenError extends Error {
  constructor() {
    super("Sem permissão.");
  }
}

/** Para ações do servidor: lança se não houver sessão ou o papel não servir. */
export async function requireActor(roles?: Role[]): Promise<CurrentUser> {
  const current = await getCurrentUser();
  if (!current || (roles && !roles.includes(current.role))) throw new ForbiddenError();
  return current;
}
