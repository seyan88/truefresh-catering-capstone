/**
 * Menghasilkan snapshot ringan halaman aktif sebagai File gambar (0 dependensi eksternal)
 * untuk slot Before pada FloatingReviewDrawer agar reviewer langsung punya bukti layar aktif.
 */
export async function captureViewportSnapshotFile(pageSlug: string, activeRole: string): Promise<File> {
  const width = Math.min(1280, Math.max(640, window.innerWidth));
  const height = Math.min(760, Math.max(480, window.innerHeight));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Tidak dapat membuat snapshot canvas.');
  }

  const isDark = document.querySelector('meta[name="color-scheme"]')?.getAttribute('content') === 'dark';
  ctx.fillStyle = isDark ? '#1a231f' : '#f8f7f4';
  ctx.fillRect(0, 0, width, height);

  // Header bar snapshot
  ctx.fillStyle = '#064e3b';
  ctx.fillRect(0, 0, width, 58);
  ctx.fillStyle = '#f6e6b4';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText(`True Fresh Catering Bali — Snapshot Before (${pageSlug})`, 24, 35);

  ctx.fillStyle = isDark ? '#e6ece8' : '#123128';
  ctx.font = 'bold 24px serif';
  const heading = document.querySelector('.page-headline')?.textContent?.trim() || `Halaman ${pageSlug}`;
  ctx.fillText(heading.slice(0, 48), 28, 108);

  ctx.fillStyle = isDark ? '#9ab0a7' : '#526861';
  ctx.font = '14px sans-serif';
  ctx.fillText(
    `Role: ${activeRole} | Viewport: ${window.innerWidth}x${window.innerHeight} | Waktu: ${new Date().toLocaleTimeString('id-ID')} WITA`,
    28,
    136,
  );

  // Capture ringkasan blok visual yang terlihat di viewport
  const panels = Array.from(document.querySelectorAll('main .tone-panel, main .tone-band, main section')).slice(0, 6);
  let yCursor = 166;
  for (const el of panels) {
    if (yCursor > height - 80) break;
    const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (!text) continue;
    ctx.fillStyle = isDark ? '#25312c' : '#ffffff';
    ctx.fillRect(28, yCursor, width - 56, 68);
    ctx.strokeStyle = isDark ? '#35473f' : '#dfd8c8';
    ctx.strokeRect(28, yCursor, width - 56, 68);

    ctx.fillStyle = isDark ? '#edf2ef' : '#18362d';
    ctx.font = '13px sans-serif';
    ctx.fillText(text.slice(0, 108), 42, yCursor + 28);
    ctx.fillStyle = isDark ? '#9cb3aa' : '#657a73';
    ctx.font = '12px sans-serif';
    ctx.fillText(text.slice(108, 210), 42, yCursor + 50);
    yCursor += 82;
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Gagal membuat blob snapshot.'))), 'image/webp', 0.8);
  });

  return new File([blob], `before-${pageSlug.replace(/\W+/g, '_')}.webp`, { type: 'image/webp' });
}
