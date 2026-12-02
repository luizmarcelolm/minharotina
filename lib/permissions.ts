export type Role = "superadmin" | "admin" | "user";
export type Status = "active" | "blocked";

export type Actor = { id: string; role: Role };
export type Target = { id: string; role: Role; createdBy: string | null };

export function isRole(value: unknown): value is Role {
  return value === "superadmin" || value === "admin" || value === "user";
}

export function canLogin(status: string): boolean {
  return status === "active";
}

export type InviteRole = "admin" | "user";

/** Superadmin convida admin e usuário; admin convida só usuário; usuário não convida. */
export function canInviteRole(actor: Role, target: InviteRole): boolean {
  if (actor === "superadmin") return true;
  if (actor === "admin") return target === "user";
  return false;
}

export function canAccessSystem(role: Role): boolean {
  return role === "superadmin";
}

export function canAccessTasks(role: Role): boolean {
  return role === "admin" || role === "superadmin";
}

/** Só o superadmin bloqueia, e só admins. Ninguém bloqueia a si mesmo. */
export function canBlock(actor: Actor, target: Target): boolean {
  return actor.role === "superadmin" && target.role === "admin" && actor.id !== target.id;
}

/** Superadmin enxerga todos. Admin, só quem ele convidou. Usuário, só a si mesmo. */
export function canViewUser(actor: Actor, target: Target): boolean {
  if (actor.id === target.id) return true;
  if (actor.role === "superadmin") return true;
  if (actor.role === "admin") return target.role === "user" && target.createdBy === actor.id;
  return false;
}

/** Tarefa é do filho. Superadmin mexe em qualquer filho; admin, só nos que convidou. */
export function canManageTasks(actor: Actor, target: Target): boolean {
  return canAccessTasks(actor.role) && target.role === "user" && canViewUser(actor, target);
}

/**
 * Excluir apaga a conta e as marcações. Só se exclui usuário (filho): o superadmin
 * qualquer um; o admin só os que convidou. Ninguém exclui a si mesmo.
 */
export function canDeleteUser(actor: Actor, target: Target): boolean {
  if (actor.id === target.id || target.role !== "user") return false;
  if (actor.role === "superadmin") return true;
  return actor.role === "admin" && target.createdBy === actor.id;
}

export type NavItem = { href: string; label: string };

/** Barra de baixo. Usuário (filho) não tem barra. */
export function navFor(role: Role): NavItem[] {
  if (role === "admin") {
    return [
      { href: "/hoje", label: "Hoje" },
      { href: "/tarefas", label: "Tarefas" },
      { href: "/perfil", label: "Perfil" },
    ];
  }
  if (role === "superadmin") {
    return [
      { href: "/hoje", label: "Hoje" },
      { href: "/tarefas", label: "Tarefas" },
      { href: "/sistema", label: "Sistema" },
      { href: "/perfil", label: "Perfil" },
    ];
  }
  return [];
}
