export const STACK_LIMIT = 4096;
export const MESSAGE_LIMIT = 500;

const RULES: [RegExp, string][] = [
  [/postgres(?:ql)?:\/\/\S+/gi, "[conexão]"],
  [/\b[\w.+-]+@[\w-]+(?:\.[\w-]+)+\b/g, "[e-mail]"],
  [/\b(?:authorization|cookie|set-cookie)\s*[:=]\s*[^\n]+/gi, "[cabeçalho]"],
  [/\bbearer\s+[\w.~+/=-]+/gi, "[token]"],
  [/\b(?:password|senha|secret|token|api[_-]?key)\s*[:=]\s*\S+/gi, "[segredo]"],
  [/\b[A-Za-z0-9_-]{32,}\b/g, "[token]"],
  [/"[^"\n]*"/g, '"[texto]"'],
  [/'[^'\n]*'/g, "'[texto]'"],
];

export function sanitizeText(input: string): string {
  return RULES.reduce((text, [pattern, replacement]) => text.replace(pattern, replacement), input);
}

export function sanitizeMessage(input: string): string {
  return sanitizeText(input).replace(/\s+/g, " ").trim().slice(0, MESSAGE_LIMIT) || "Erro sem mensagem";
}

export function sanitizeStack(input: string | undefined | null): string | null {
  if (!input) return null;
  return sanitizeText(input).slice(0, STACK_LIMIT);
}

/** Troca trechos longos da rota (como o token do convite) e remove a query. */
export function sanitizeRoute(input: string): string {
  const path = input.split("?")[0].split("#")[0];
  return path.replace(/[A-Za-z0-9_-]{20,}/g, "[token]").slice(0, 200) || "/";
}
