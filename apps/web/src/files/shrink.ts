/**
 * A JPEG of what is in an image, not bigger than `side`. `square` cuts what is
 * left over. Null if the browser cannot open it.
 */
export async function shrink(
  file: File,
  side: number,
  { square = false } = {},
): Promise<File | null> {
  try {
    const image = await createImageBitmap(file);
    const { width, height } = image;
    const scale = Math.min(
      1,
      side / (square ? Math.min(width, height) : Math.max(width, height)),
    );
    const [wide, high] = [width * scale, height * scale];
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(square ? Math.min(wide, high) : wide) || 1;
    canvas.height = Math.round(square ? Math.min(wide, high) : high) || 1;
    const context = canvas.getContext('2d')!;
    // A JPEG has no transparent parts: they would be black.
    context.fillStyle = 'white';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(
      image,
      (canvas.width - wide) / 2,
      (canvas.height - high) / 2,
      wide,
      high,
    );
    image.close();
    const blob = await new Promise<Blob | null>((done) =>
      canvas.toBlob(done, 'image/jpeg', 0.85),
    );
    const name = `${file.name.replace(/\.[^.]+$/, '')}.jpg`;
    return blob && new File([blob], name, { type: blob.type });
  } catch {
    return null;
  }
}
