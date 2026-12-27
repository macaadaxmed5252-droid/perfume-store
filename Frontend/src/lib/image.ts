/** Shrinks a photo in the browser and re-encodes it, which also removes location data. */
export async function prepareImage(file: File, maxSide: number): Promise<Blob> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Choose a JPEG, PNG or WebP image');
  if (file.size > 15_000_000) throw new Error('This image is larger than 15 MB');
  const bitmap = await createImageBitmap(file).catch(() => { throw new Error('This image cannot be opened'); });
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  for (const quality of [0.86, 0.7, 0.5]) {
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/webp', quality));
    if (blob && blob.size < 950_000) return blob;
  }
  throw new Error('This image is too large. Try a smaller one.');
}
