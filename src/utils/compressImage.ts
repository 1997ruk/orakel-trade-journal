const MAX_SIDE = 1600;

/**
 * Makes a screenshot light enough to send on a mobile network, still readable. Drawing it again
 * also leaves out what a photo hides, such as the place where it was taken.
 */
export async function compressImage(file: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    // A browser that cannot write WebP gives a PNG instead
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/webp', 0.8));
    if (!blob) throw new Error('The image could not be drawn');
    return blob;
  } finally {
    bitmap.close();
  }
}
