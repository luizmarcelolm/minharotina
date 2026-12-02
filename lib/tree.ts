type Node = { id: string; createdBy: string | null };

/** Quantas contas descendem de `id` (as que ele convidou, as que elas convidaram, e assim por diante). */
export function countDescendants(accounts: Node[], id: string): number {
  const children = new Map<string, string[]>();
  for (const account of accounts) {
    if (!account.createdBy) continue;
    children.set(account.createdBy, [...(children.get(account.createdBy) ?? []), account.id]);
  }
  const seen = new Set<string>();
  const queue = [id];
  while (queue.length > 0) {
    for (const child of children.get(queue.pop()!) ?? []) {
      if (!seen.has(child)) {
        seen.add(child);
        queue.push(child);
      }
    }
  }
  seen.delete(id);
  return seen.size;
}
