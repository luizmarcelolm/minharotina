import { MAX_SIDE, PHOTO_TYPE, fitWithin } from "@/lib/photo";

/** Reduz a imagem no próprio celular (lado maior 512 px) e devolve um JPEG. */
export async function resizeToJpeg(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const { width, height } = fitWithin(bitmap.width, bitmap.height, MAX_SIDE);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("canvas indisponível");
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, PHOTO_TYPE, 0.85));
  if (!blob) throw new Error("falha ao gerar a imagem");
  return blob;
}
