export const MAX_SIDE = 512;
export const MAX_PHOTO_BYTES = 300 * 1024;
export const PHOTO_TYPE = "image/jpeg";

/** Reduz mantendo a proporção, de modo que o lado maior não passe de `max`. Nunca amplia. */
export function fitWithin(width: number, height: number, max = MAX_SIDE) {
  const longest = Math.max(width, height);
  if (longest <= max) return { width, height };
  const scale = max / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export function isJpeg(bytes: Uint8Array): boolean {
  return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

export type PhotoCheck = { ok: true } | { ok: false; error: string };

/** Confere o que chegou ao servidor: JPEG de verdade e dentro do limite de tamanho. */
export function checkPhoto(bytes: Uint8Array): PhotoCheck {
  if (bytes.length === 0) return { ok: false, error: "Escolha uma imagem." };
  if (bytes.length > MAX_PHOTO_BYTES) return { ok: false, error: "A imagem é grande demais." };
  if (!isJpeg(bytes)) return { ok: false, error: "Formato de imagem inválido." };
  return { ok: true };
}

/** Primeira letra do nome, para quando não há foto. */
export function initialOf(name: string): string {
  const first = Array.from(name.trim())[0];
  return first ? first.toUpperCase() : "?";
}
