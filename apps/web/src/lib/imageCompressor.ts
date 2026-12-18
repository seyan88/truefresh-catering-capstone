export type ClientCompressionProfile = 'review' | 'receipt';

export interface CompressedImageResult {
  file: File;
  previewUrl: string;
  originalBytes: number;
  compressedBytes: number;
  width: number;
  height: number;
  savedPct: number;
}

function canvasToWebPBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error('Gagal mengompresi gambar ke WebP.'));
        else resolve(blob);
      },
      'image/webp',
      quality,
    );
  });
}

export async function compressImageToWebP(
  input: Blob | File,
  profile: ClientCompressionProfile,
  baseName = 'image',
): Promise<CompressedImageResult> {
  const originalBytes = input.size;
  const bitmap = await createImageBitmap(input);

  const maxDimension = profile === 'review' ? 1280 : 1600;
  const targetMaxBytes = profile === 'review' ? 150 * 1024 : 400 * 1024;
  const qualities = profile === 'review' ? [0.78, 0.66, 0.54, 0.42] : [0.85, 0.74, 0.62];

  const maxSide = Math.max(bitmap.width, bitmap.height);
  const initialScale = maxSide > maxDimension ? maxDimension / maxSide : 1;
  let width = Math.max(1, Math.round(bitmap.width * initialScale));
  let height = Math.max(1, Math.round(bitmap.height * initialScale));

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    throw new Error('Canvas 2D context tidak tersedia.');
  }

  let bestBlob: Blob | null = null;
  for (const q of qualities) {
    canvas.width = width;
    canvas.height = height;
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);
    const blob = await canvasToWebPBlob(canvas, q);
    bestBlob = blob;
    if (blob.size <= targetMaxBytes) break;
  }

  if (bestBlob && bestBlob.size > targetMaxBytes) {
    const shrinkScale = profile === 'review' ? 0.72 : 0.78;
    width = Math.max(1, Math.round(width * shrinkScale));
    height = Math.max(1, Math.round(height * shrinkScale));
    canvas.width = width;
    canvas.height = height;
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);
    bestBlob = await canvasToWebPBlob(canvas, 0.44);
  }

  bitmap.close();
  if (!bestBlob) throw new Error('Kompresi gambar gagal.');

  const file = new File([bestBlob], `${baseName.replace(/\.[^.]+$/, '')}.webp`, {
    type: 'image/webp',
  });
  const previewUrl = URL.createObjectURL(file);
  const savedPct =
    originalBytes > 0
      ? Math.max(0, Math.round(((originalBytes - file.size) / originalBytes) * 100))
      : 0;

  return {
    file,
    previewUrl,
    originalBytes,
    compressedBytes: file.size,
    width,
    height,
    savedPct,
  };
}

export function formatBytesCompact(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}