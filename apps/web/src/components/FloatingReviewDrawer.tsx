import { useEffect, useRef, useState, type ClipboardEvent } from 'react';
import { useLocation } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Camera, Lock, MessageSquarePlus, Send, Upload, X } from 'lucide-react';
import {
  REVIEW_CATEGORIES,
  TEAM_REVIEWERS,
  type ReviewCategory,
  type TeamReviewer,
} from '@truefresh/shared';
import { apiFetch } from '../lib/apiClient';
import { compressImageToWebP, formatBytesCompact, type CompressedImageResult } from '../lib/imageCompressor';
import { captureViewportSnapshotFile } from '../lib/screenCapture';
import { useDialogLightDismiss } from '../lib/useDialogLightDismiss';
import { useUiStore } from '../stores/useUiStore';
import { BeforeAfterSlider } from './BeforeAfterSlider';

interface ReviewThreadDTO {
  id: string;
  pageSlug: string;
  activeRole: string;
  reviewerName: string;
  category: ReviewCategory;
  comment: string;
  status: 'BARU' | 'DIPROSES' | 'SELESAI';
  resolutionNote: string;
  viewportWidth: number;
  createdAt: string;
  attachments: Array<{
    id: string;
    slotKind: 'before' | 'after';
    filePath: string;
    byteSize: number;
    widthPx: number;
    heightPx: number;
  }>;
}

export function FloatingReviewDrawer() {
  const location = useLocation();
  const pageSlug = location.pathname || '/';
  const queryClient = useQueryClient();

  const {
    activeRole,
    isReviewDrawerOpen,
    setReviewDrawerOpen,
    reviewerSession,
    setReviewerSession,
    showToast,
  } = useUiStore();

  const dialogRef = useRef<HTMLDialogElement | null>(null);
  useDialogLightDismiss(dialogRef, isReviewDrawerOpen, () => setReviewDrawerOpen(false));

  // Cek sesi PIN reviewer saat mount
  useEffect(() => {
    apiFetch<{ unlocked: boolean; reviewerName: TeamReviewer | null }>('/api/v1/review-auth/session')
      .then((res) => setReviewerSession(res.unlocked, res.reviewerName))
      .catch(() => {});
  }, [setReviewerSession]);

  const { data: pageReviews = [], isLoading } = useQuery({
    queryKey: ['reviews', { pageSlug }],
    queryFn: () => apiFetch<ReviewThreadDTO[]>(`/api/v1/reviews?pageSlug=${encodeURIComponent(pageSlug)}`),
  });

  // Form PIN
  const [selectedReviewer, setSelectedReviewer] = useState<TeamReviewer>('Sulastian');
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  // Form Komentar & Before/After
  const [category, setCategory] = useState<ReviewCategory>('Tambah Fitur');
  const [comment, setComment] = useState('');
  const [beforeImg, setBeforeImg] = useState<CompressedImageResult | null>(null);
  const [afterImg, setAfterImg] = useState<CompressedImageResult | null>(null);
  const [compressBusy, setCompressBusy] = useState(false);

  const verifyPinMut = useMutation({
    mutationFn: () =>
      apiFetch<{ unlocked: boolean; reviewerName: TeamReviewer }>('/api/v1/review-auth/verify-pin', {
        method: 'POST',
        body: JSON.stringify({ reviewerName: selectedReviewer, pin: pinInput }),
      }),
    onSuccess: (res) => {
      setPinError('');
      setPinInput('');
      setReviewerSession(true, res.reviewerName);
      showToast(`Mode reviewer terbuka untuk ${res.reviewerName}`);
    },
    onError: (err: Error) => setPinError(err.message),
  });

  const submitReviewMut = useMutation({
    mutationFn: async () => {
      const fd = new FormData();
      fd.append('pageSlug', pageSlug);
      fd.append('activeRole', activeRole);
      fd.append('category', category);
      fd.append('comment', comment);
      fd.append('viewportWidth', String(window.innerWidth));
      if (beforeImg) fd.append('beforeImage', beforeImg.file);
      if (afterImg) fd.append('afterImage', afterImg.file);
      return apiFetch<ReviewThreadDTO>('/api/v1/reviews', {
        method: 'POST',
        body: fd,
      });
    },
    onSuccess: () => {
      setComment('');
      if (beforeImg) URL.revokeObjectURL(beforeImg.previewUrl);
      if (afterImg) URL.revokeObjectURL(afterImg.previewUrl);
      setBeforeImg(null);
      setAfterImg(null);
      queryClient.invalidateQueries({ queryKey: ['reviews'] });
      showToast('Komentar & foto revisi terkompresi berhasil dikirim!');
    },
    onError: (err: Error) => showToast(err.message),
  });

  const handleImagePicked = async (slot: 'before' | 'after', file: Blob) => {
    setCompressBusy(true);
    try {
      const compressed = await compressImageToWebP(file, 'review', slot);
      if (slot === 'before') {
        if (beforeImg) URL.revokeObjectURL(beforeImg.previewUrl);
        setBeforeImg(compressed);
      } else {
        if (afterImg) URL.revokeObjectURL(afterImg.previewUrl);
        setAfterImg(compressed);
      }
    } catch (err) {
      showToast((err as Error).message);
    } finally {
      setCompressBusy(false);
    }
  };

  const handleAutoCaptureBefore = async () => {
    setCompressBusy(true);
    try {
      // Tutup dialog sesaat tidak perlu karena captureViewportSnapshotFile membaca DOM main
      const file = await captureViewportSnapshotFile(pageSlug, activeRole);
      const compressed = await compressImageToWebP(file, 'review', 'before-screen');
      if (beforeImg) URL.revokeObjectURL(beforeImg.previewUrl);
      setBeforeImg(compressed);
    } catch (err) {
      showToast((err as Error).message);
    } finally {
      setCompressBusy(false);
    }
  };

  const handlePaste = async (e: ClipboardEvent<HTMLDivElement>, slot: 'before' | 'after') => {
    const items = Array.from(e.clipboardData.items);
    const imgItem = items.find((it) => it.type.startsWith('image/'));
    if (!imgItem) return;
    const blob = imgItem.getAsFile();
    if (blob) {
      e.preventDefault();
      await handleImagePicked(slot, blob);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setReviewDrawerOpen(true)}
        data-testid="open-review-drawer"
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full border-2 border-amber-400 bg-[#161c26] px-4 py-3 text-xs font-bold text-[#f4f1ea] shadow-lg transition hover:-translate-y-0.5"
      >
        <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-extrabold text-[#161c26]">
          TIM
        </span>
        <MessageSquarePlus className="h-4 w-4 text-amber-300" />
        <span>Review Halaman ({pageReviews.length})</span>
      </button>

      <dialog
        ref={dialogRef}
        closedby="any"
        aria-labelledby="review-drawer-title"
        className="tf-dialog-drawer"
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between border-b-2 border-amber-400/70 bg-[#161c26] px-5 py-4 text-[#f4f1ea]">
            <div>
              <p className="text-[10px] font-extrabold tracking-widest uppercase text-amber-300">
                Alat Internal Tim Capstone (Bukan Fitur Web UMKM)
              </p>
              <h2 id="review-drawer-title" className="font-serif text-lg font-bold">
                Masukan &amp; Revisi Before / After ({pageSlug})
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setReviewDrawerOpen(false)}
              aria-label="Tutup laci revisi"
              className="rounded-lg p-2 text-[#f4f1ea] hover:bg-white/15"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto p-5" data-lenis-prevent="true">
            {!reviewerSession.unlocked ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  verifyPinMut.mutate();
                }}
                className="tone-band space-y-3 p-4"
              >
                <div className="flex items-center gap-2 text-sm font-bold text-[var(--accent-pandan)]">
                  <Lock className="h-4 w-4" />
                  <span>Buka Akses Kirim Revisi (1x per Browser)</span>
                </div>
                <p className="text-xs text-[var(--ink-muted)]">
                  Tampilan web ini terbuka publik, namun pengiriman komentar &amp; foto wajib memilih identitas tim + PIN tim.
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block text-xs font-semibold">
                    Nama Anggota Tim
                    <select
                      value={selectedReviewer}
                      onChange={(e) => setSelectedReviewer(e.target.value as TeamReviewer)}
                      className="mt-1 w-full rounded-xl border border-[var(--divider-soft)] bg-[var(--surface-step-2)] px-3 py-2 text-sm"
                    >
                      {TEAM_REVIEWERS.map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-xs font-semibold">
                    PIN Tim
                    <input
                      type="password"
                      value={pinInput}
                      onChange={(e) => setPinInput(e.target.value)}
                      placeholder="Masukkan PIN tim"
                      required
                      className="mt-1 w-full rounded-xl border border-[var(--divider-soft)] bg-[var(--surface-step-2)] px-3 py-2 text-sm"
                    />
                  </label>
                </div>
                {pinError && <p className="text-xs font-semibold text-[var(--accent-danger)]">{pinError}</p>}
                <button
                  type="submit"
                  disabled={verifyPinMut.isPending}
                  className="w-full rounded-xl bg-[var(--accent-pandan)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-pandan-ink)] disabled:opacity-50"
                >
                  {verifyPinMut.isPending ? 'Memverifikasi...' : 'Verifikasi PIN & Aktifkan Komentar'}
                </button>
              </form>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  submitReviewMut.mutate();
                }}
                className="tone-band space-y-3 p-4"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[var(--accent-pandan)]">
                    Pengirim aktif: {reviewerSession.reviewerName}
                  </span>
                  <span className="rounded-full bg-[var(--surface-tint-emerald)] px-2.5 py-0.5 text-[11px] font-semibold">
                    WebP &le; 150 KB Otomatis
                  </span>
                </div>

                <label className="block text-xs font-semibold">
                  Kategori Masukan
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ReviewCategory)}
                    className="mt-1 w-full rounded-xl border border-[var(--divider-soft)] bg-[var(--surface-step-2)] px-3 py-2 text-sm"
                  >
                    {REVIEW_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-xs font-semibold">
                  Catatan Revisi Halaman Ini
                  <textarea
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    rows={3}
                    required
                    minLength={5}
                    placeholder="Contoh: Di bagian ini tambahkan filter status atau geser tombol ke atas..."
                    style={{ fieldSizing: 'content' } as React.CSSProperties}
                    className="mt-1 w-full rounded-xl border border-[var(--divider-soft)] bg-[var(--surface-step-2)] px-3 py-2 text-sm"
                  />
                </label>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {/* Slot Before */}
                  <div
                    onPaste={(e) => handlePaste(e, 'before')}
                    tabIndex={0}
                    className="rounded-xl border border-dashed border-[var(--divider-soft)] bg-[var(--surface-step-2)] p-3 text-xs"
                  >
                    <p className="mb-1.5 font-bold">Foto BEFORE</p>
                    {beforeImg ? (
                      <div className="space-y-1.5">
                        <img src={beforeImg.previewUrl} alt="Preview Before" className="h-24 w-full rounded-lg object-cover" />
                        <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                          {formatBytesCompact(beforeImg.originalBytes)} &rarr; {formatBytesCompact(beforeImg.compressedBytes)} (-{beforeImg.savedPct}%)
                        </p>
                        <button
                          type="button"
                          onClick={() => setBeforeImg(null)}
                          className="text-[11px] underline"
                        >
                          Ganti foto
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <label className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--surface-step-1)] px-2.5 py-1.5 font-medium hover:opacity-90">
                          <Upload className="h-3.5 w-3.5" />
                          <span>Pilih / Ctrl+V</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) handleImagePicked('before', f);
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={handleAutoCaptureBefore}
                          className="flex w-full items-center gap-1.5 rounded-lg bg-[var(--surface-tint-emerald)] px-2.5 py-1.5 font-medium"
                        >
                          <Camera className="h-3.5 w-3.5" />
                          <span>Tangkap Layar Ini</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Slot After */}
                  <div
                    onPaste={(e) => handlePaste(e, 'after')}
                    tabIndex={0}
                    className="rounded-xl border border-dashed border-[var(--divider-soft)] bg-[var(--surface-step-2)] p-3 text-xs"
                  >
                    <p className="mb-1.5 font-bold">Foto AFTER (Saran)</p>
                    {afterImg ? (
                      <div className="space-y-1.5">
                        <img src={afterImg.previewUrl} alt="Preview After" className="h-24 w-full rounded-lg object-cover" />
                        <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                          {formatBytesCompact(afterImg.originalBytes)} &rarr; {formatBytesCompact(afterImg.compressedBytes)} (-{afterImg.savedPct}%)
                        </p>
                        <button
                          type="button"
                          onClick={() => setAfterImg(null)}
                          className="text-[11px] underline"
                        >
                          Ganti foto
                        </button>
                      </div>
                    ) : (
                      <label className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--surface-step-1)] px-2.5 py-2 font-medium hover:opacity-90">
                        <Upload className="h-3.5 w-3.5" />
                        <span>Pilih / Ctrl+V</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleImagePicked('after', f);
                          }}
                        />
                      </label>
                    )}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={compressBusy || submitReviewMut.isPending || comment.trim().length < 5}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-pandan)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-pandan-ink)] disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  <span>
                    {compressBusy
                      ? 'Mengompresi WebP...'
                      : submitReviewMut.isPending
                        ? 'Mengirim...'
                        : 'Kirim Komentar & Revisi'}
                  </span>
                </button>
              </form>
            )}

            <div className="space-y-3">
              <h3 className="text-xs font-bold tracking-wider uppercase text-[var(--ink-muted)]">
                Riwayat Komentar Halaman Ini ({pageReviews.length})
              </h3>
              {isLoading && <p className="text-xs text-[var(--ink-muted)]">Memuat komentar...</p>}
              {!isLoading && pageReviews.length === 0 && (
                <p className="rounded-xl bg-[var(--surface-step-1)] p-4 text-xs text-[var(--ink-muted)]">
                  Belum ada komentar untuk {pageSlug}. Jadilah anggota tim pertama yang memberi masukan!
                </p>
              )}
              {pageReviews.map((rev) => {
                const before = rev.attachments.find((a) => a.slotKind === 'before');
                const after = rev.attachments.find((a) => a.slotKind === 'after');
                return (
                  <article key={rev.id} className="tone-panel space-y-2.5 border border-[var(--divider-soft)] p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-bold">
                        {rev.reviewerName} · <span className="text-[var(--ink-muted)]">{rev.category}</span>
                      </span>
                      <span className="rounded-full bg-[var(--surface-tint-spice)] px-2.5 py-0.5 text-[11px] font-bold">
                        {rev.status}
                      </span>
                    </div>
                    <p className="text-sm leading-relaxed">{rev.comment}</p>
                    {before && after ? (
                      <BeforeAfterSlider
                        beforeUrl={before.filePath}
                        afterUrl={after.filePath}
                        beforeMeta={formatBytesCompact(before.byteSize)}
                        afterMeta={formatBytesCompact(after.byteSize)}
                      />
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        {before && (
                          <div className="text-[11px]">
                            <p className="mb-1 font-semibold">BEFORE ({formatBytesCompact(before.byteSize)})</p>
                            <img src={before.filePath} alt="Before" className="h-24 w-full rounded-lg object-cover" />
                          </div>
                        )}
                        {after && (
                          <div className="text-[11px]">
                            <p className="mb-1 font-semibold">AFTER ({formatBytesCompact(after.byteSize)})</p>
                            <img src={after.filePath} alt="After" className="h-24 w-full rounded-lg object-cover" />
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      </dialog>
    </>
  );
}
