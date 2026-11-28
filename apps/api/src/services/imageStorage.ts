import { randomUUID } from 'node:crypto';
import { mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

// Guardrail RAM WSL2 (2.8 GiB)
sharp.concurrency(1);
sharp.cache(false);

export type CompressionProfile = 'review' | 'receipt';

export interface StoredWebPResult {
  bucket: 'reviews' | 'receipts';
  filename: string;
  publicPath: string;
  byteSize: number;
  widthPx: number;
  heightPx: number;
}

export class UploadValidationError extends Error {
  constructor(
    public readonly code: 'ERR_UPLOAD_001' | 'ERR_UPLOAD_002',
    public readonly statusCode: number,
    message: string,
  ) {
    super(message);
  }
}

export function detectBitmapMagic(buf: Buffer): 'jpeg' | 'png' | 'webp' | null {
  if (buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpeg';
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'png';
  }
  // WEBP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

function getDirectorySizeBytes(dirPath: string): number {
  let total = 0;
  try {
    for (const entry of readdirSync(dirPath, { withFileTypes: true })) {
      const full = join(dirPath, entry.name);
      if (entry.isDirectory()) {
        total += getDirectorySizeBytes(full);
      } else if (entry.isFile()) {
        total += statSync(full).size;
      }
    }
  } catch {
    return 0;
  }
  return total;
}

export async function sanitizeAndStoreWebP(
  rawBuffer: Buffer,
  profile: CompressionProfile,
  uploadRootDir: string,
  maxDirMb: number,
): Promise<StoredWebPResult> {
  if (rawBuffer.length === 0) {
    throw new UploadValidationError('ERR_UPLOAD_002', 400, 'Berkas gambar kosong.');
  }

  // Tolak SVG/HTML/XML teks secara eksplisit sebelum Sharp
  const headText = rawBuffer.subarray(0, 256).toString('utf8').trimStart().toLowerCase();
  if (headText.startsWith('<svg') || headText.startsWith('<?xml') || headText.startsWith('<!doctype') || headText.startsWith('<html')) {
    throw new UploadValidationError('ERR_UPLOAD_002', 400, 'Format SVG atau HTML dilarang demi keamanan XSS.');
  }

  const detected = detectBitmapMagic(rawBuffer);
  if (!detected) {
    throw new UploadValidationError(
      'ERR_UPLOAD_002',
      400,
      'Berkas bukan gambar bitmap valid (hanya PNG, JPEG, atau WebP yang diizinkan).',
    );
  }

  mkdirSync(uploadRootDir, { recursive: true });
  const currentTotalMb = getDirectorySizeBytes(uploadRootDir) / (1024 * 1024);
  if (currentTotalMb >= maxDirMb) {
    throw new UploadValidationError(
      'ERR_UPLOAD_001',
      413,
      `Kuota penyimpanan gambar (${maxDirMb} MB) sudah penuh.`,
    );
  }

  const maxWidth = profile === 'review' ? 1280 : 1600;
  const targetMaxBytes = profile === 'review' ? 150 * 1024 : 400 * 1024;
  const attempts: Array<{ width: number; quality: number }> =
    profile === 'review'
      ? [
          { width: maxWidth, quality: 76 },
          { width: maxWidth, quality: 62 },
          { width: maxWidth, quality: 48 },
          { width: 960, quality: 40 },
          { width: 800, quality: 32 },
        ]
      : [
          { width: maxWidth, quality: 85 },
          { width: maxWidth, quality: 72 },
          { width: maxWidth, quality: 58 },
          { width: 1200, quality: 48 },
        ];
  const bucket = profile === 'review' ? 'reviews' : 'receipts';

  let outBuffer: Buffer | null = null;
  let metaWidth = maxWidth;
  let metaHeight = maxWidth;

  for (const step of attempts) {
    const pipeline = sharp(rawBuffer, { limitInputPixels: 25_000_000 })
      .rotate()
      .resize({ width: step.width, withoutEnlargement: true })
      .webp({ quality: step.quality, effort: 4 });
    // Catatan: sharp tidak memanggil .withMetadata() sehingga EXIF/GPS otomatis terhapus 100%
    const { data, info } = await pipeline.toBuffer({ resolveWithObject: true });
    outBuffer = data;
    metaWidth = info.width;
    metaHeight = info.height;
    if (data.length <= targetMaxBytes) {
      break;
    }
  }

  if (!outBuffer || outBuffer.length > targetMaxBytes) {
    throw new UploadValidationError(
      'ERR_UPLOAD_001',
      413,
      `Gambar masih melebihi batas kompresi ${(targetMaxBytes / 1024).toFixed(0)} KB.`,
    );
  }

  const bucketDir = join(uploadRootDir, bucket);
  mkdirSync(bucketDir, { recursive: true });
  const filename = `${randomUUID()}.webp`;
  writeFileSync(join(bucketDir, filename), outBuffer);

  return {
    bucket,
    filename,
    publicPath: `/uploads/${bucket}/${filename}`,
    byteSize: outBuffer.length,
    widthPx: metaWidth,
    heightPx: metaHeight,
  };
}
