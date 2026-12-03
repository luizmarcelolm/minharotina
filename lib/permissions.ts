export type Role = "superadmin" | "admin" | "user";
export type Status = "active" | "blocked";

export type Actor = {
  id: string;
  role: Role;
  groupId?: string | null;
  /**
   * Admin que entrou na família por convite: os filhos que ele foi autorizado a ver (além dos que
   * ele mesmo criou). Nulo ou ausente: vê a família toda, como o admin que abriu a família.
   */
  accessIds?: string[] | null;
};
export type Target = { id: string; role: Role; createdBy: string | null; groupId?: string | null };

export function isRole(value: unknown): value is Role {
  return value === "superadmin" || value === "admin" || value === "user";
}

export function canLogin(status: string): boolean {
  return status === "active";
}

export type InviteRole = "admin" | "user";

/**
 * Superadmin e admin convidam admin ou usuário; usuário não convida.
 * Admin convidado por admin é da mesma família: vê os mesmos filhos.
 */
export function canInviteRole(actor: Role, target: InviteRole): boolean {
  return (actor === "superadmin" || actor === "admin") && (target === "admin" || target === "user");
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

/**
 * Superadmin enxerga todos. Admin enxerga os filhos da sua família; se entrou por convite com
 * uma lista de filhos, só os dessa lista e os que ele mesmo criou. Usuário, só a si mesmo.
 */
export function canViewUser(actor: Actor, target: Target): boolean {
  if (actor.id === target.id) return true;
  if (actor.role === "superadmin") return true;
  if (actor.role === "admin") {
    if (target.role !== "user" || !actor.groupId || target.groupId !== actor.groupId) return false;
    return !actor.accessIds || actor.accessIds.includes(target.id) || target.createdBy === actor.id;
  }
  return false;
}

/** Tarefa é do filho. Superadmin mexe em qualquer filho; admin, nos filhos da sua família. */
export function canManageTasks(actor: Actor, target: Target): boolean {
  return canAccessTasks(actor.role) && target.role === "user" && canViewUser(actor, target);
}

/**
 * Excluir apaga a conta e as marcações. O superadmin exclui quem quiser; o admin só
 * os usuários que convidou. Ninguém exclui a si mesmo.
 */
export function canDeleteUser(actor: Actor, target: Target): boolean {
  if (actor.id === target.id) return false;
  if (actor.role === "superadmin") return true;
  return actor.role === "admin" && target.role === "user" && target.createdBy === actor.id;
}

export type NavItem = { href: string; label: string };

/** Barra de baixo. O Sistema do superadmin fica dentro do Perfil, para a barra caber no celular. */
export function navFor(role: Role): NavItem[] {
  if (role === "user") {
    return [
      { href: "/hoje", label: "Tarefas" },
      { href: "/conquistas", label: "Conquistas" },
      { href: "/perfil", label: "Perfil" },
    ];
  }
  return [
    { href: "/hoje", label: "Hoje" },
    { href: "/tarefas", label: "Tarefas" },
    { href: "/conquistas", label: "Conquistas" },
    { href: "/perfil", label: "Perfil" },
  ];
}
