import type { InviteRole, Role } from "./permissions";

export type Creator = { id: string; role: Role; createdBy: string | null; groupId: string | null };

/**
 * Família e "convidado por" da conta nova, a partir de quem criou o convite.
 *
 * - Filho convidado por admin entra na família do admin. Por superadmin, fica sem família
 *   (só o superadmin vê).
 * - Admin convidado por superadmin funda uma família nova (o id dele é o id da família).
 * - Admin convidado por admin entra na família de quem convidou e fica ao lado dele na
 *   árvore (convidado pelo mesmo superadmin): excluir um dos dois não leva o outro.
 */
export function membershipFor(
  creator: Creator,
  inviteRole: InviteRole,
  newUserId: string,
): { groupId: string | null; createdBy: string } {
  if (inviteRole === "user") {
    return { groupId: creator.role === "admin" ? (creator.groupId ?? creator.id) : null, createdBy: creator.id };
  }
  if (creator.role === "admin") {
    return { groupId: creator.groupId ?? creator.id, createdBy: creator.createdBy ?? creator.id };
  }
  return { groupId: newUserId, createdBy: creator.id };
}
