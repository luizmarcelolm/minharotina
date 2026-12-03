import { and, eq, inArray, isNull, or } from "drizzle-orm";
import { db, schema } from "./db";

const { adminChildAccess, user } = schema;

/**
 * Admin que entrou por convite numa família vê só os filhos escolhidos (e os que criou): devolve essa lista.
 * Admin que abriu a família vê todos: devolve null.
 */
export async function accessIdsFor(admin: { id: string; role: string; groupId: string | null }): Promise<string[] | null> {
  if (admin.role !== "admin" || !admin.groupId || admin.groupId === admin.id) return null;
  const rows = await db
    .select({ childId: adminChildAccess.childId })
    .from(adminChildAccess)
    .where(eq(adminChildAccess.adminId, admin.id));
  return rows.map((r) => r.childId);
}

/** Dos ids pedidos, os filhos que ainda não têm família (os do superadmin). */
export async function childIdsWithoutFamily(ids: string[]): Promise<string[]> {
  if (ids.length === 0) return [];
  const rows = await db
    .select({ id: user.id })
    .from(user)
    .where(and(eq(user.role, "user"), isNull(user.groupId), inArray(user.id, ids)));
  return rows.map((r) => r.id);
}

/** Dos ids pedidos, os que são mesmo filhos da família (descarta o resto). */
export async function familyChildIds(groupId: string, ids: string[]): Promise<string[]> {
  if (ids.length === 0) return [];
  const rows = await db
    .select({ id: user.id })
    .from(user)
    .where(and(eq(user.groupId, groupId), eq(user.role, "user"), inArray(user.id, ids)));
  return rows.map((r) => r.id);
}

/** Todos os filhos da família (ids). */
export async function allFamilyChildIds(groupId: string): Promise<string[]> {
  const rows = await db
    .select({ id: user.id })
    .from(user)
    .where(and(eq(user.groupId, groupId), eq(user.role, "user")));
  return rows.map((r) => r.id);
}

/** Filhos que `creator` vê agora: a família toda ou, se entrou por convite, só os escolhidos e os que criou. */
export async function visibleChildIds(creator: { id: string; role: string; groupId: string | null }): Promise<string[]> {
  if (!creator.groupId) return [];
  const access = await accessIdsFor(creator);
  const rows = await db
    .select({ id: user.id })
    .from(user)
    .where(
      and(
        eq(user.groupId, creator.groupId),
        eq(user.role, "user"),
        access ? or(eq(user.createdBy, creator.id), access.length ? inArray(user.id, access) : undefined) : undefined,
      ),
    );
  return rows.map((r) => r.id);
}

export type CoAdmin = { id: string; name: string; childIds: string[] };

/** Admins que entraram na família do fundador por convite, com os filhos que cada um vê. Só o fundador enxerga. */
export async function listCoAdmins(actor: { id: string; role: string; groupId: string | null }): Promise<CoAdmin[]> {
  if (actor.role !== "admin" || actor.groupId !== actor.id) return [];
  const admins = await db
    .select({ id: user.id, name: user.name })
    .from(user)
    .where(and(eq(user.groupId, actor.id), eq(user.role, "admin")));
  const others = admins.filter((a) => a.id !== actor.id);
  if (others.length === 0) return [];
  const rows = await db
    .select({ adminId: adminChildAccess.adminId, childId: adminChildAccess.childId })
    .from(adminChildAccess)
    .where(inArray(adminChildAccess.adminId, others.map((a) => a.id)));
  return others.map((a) => ({ ...a, childIds: rows.filter((r) => r.adminId === a.id).map((r) => r.childId) }));
}

/** O fundador troca a lista de filhos de um admin da família dele. */
export async function setAdminAccess(
  actor: { id: string; role: string; groupId: string | null },
  adminId: string,
  childIds: string[],
): Promise<boolean> {
  if (actor.role !== "admin" || actor.groupId !== actor.id || adminId === actor.id) return false;
  const [target] = await db
    .select({ id: user.id, role: user.role, groupId: user.groupId })
    .from(user)
    .where(eq(user.id, adminId))
    .limit(1);
  if (!target || target.role !== "admin" || target.groupId !== actor.id) return false;
  const valid = await familyChildIds(actor.id, childIds);
  const remove = db.delete(adminChildAccess).where(eq(adminChildAccess.adminId, adminId));
  if (valid.length === 0) await remove;
  else await db.batch([remove, db.insert(adminChildAccess).values(valid.map((childId) => ({ adminId, childId })))]);
  return true;
}
