import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  REVIEW_CATEGORIES,
  REVIEW_STATUSES,
  TEAM_REVIEWERS,
  type ReviewStatus,
} from '@truefresh/shared';
import { apiFetch } from '../lib/apiClient';
import { formatBytesCompact } from '../lib/imageCompressor';
import { useUiStore } from '../stores/useUiStore';
import { BeforeAfterSlider } from '../components/BeforeAfterSlider';

interface ReviewThreadDTO {
  id: string;
  pageSlug: string;
  activeRole: string;
  reviewerName: string;
  category: string;
  comment: string;
  status: ReviewStatus;
  resolutionNote: string;
  viewportWidth: number;
  createdAt: string;
  attachments: Array<{
    id: string;
    slotKind: 'before' | 'after';
    filePath: string;
    byteSize: number;
  }>;
}

export function ReviewHubPage() {
  const queryClient = useQueryClient();
  const { reviewerSession, setReviewDrawerOpen, showToast } = useUiStore();
  const [pageFilter, setPageFilter] = useState('');
  const [authorFilter, setAuthorFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  const qs = new URLSearchParams();
  if (pageFilter) qs.set('pageSlug', pageFilter);
  if (authorFilter) qs.set('author', authorFilter);
  if (statusFilter) qs.set('status', statusFilter);
  if (categoryFilter) qs.set('category', categoryFilter);

  const { data: reviews = [], isLoading } = useQuery({
    queryKey: ['reviews', 'hub', pageFilter, authorFilter, statusFilter, categoryFilter],
    queryFn: () => apiFetch<ReviewThreadDTO[]>(`/api/v1/reviews?${qs.toString()}`),
  });

  const updateStatusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: ReviewStatus }) =>
      apiFetch(`/api/v1/reviews/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reviews'] });
      showToast('Status tiket revisi diperbarui.');
    },
    onError: (err: Error) => showToast(err.message),
  });

  return (
    <div className="space-y-6">
      <div data-testid="review-hub-banner" className="rounded-2xl border-l-4 border-amber-400 bg-[#161c26] px-5 py-4 text-[#f4f1ea]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-block rounded bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold tracking-wider uppercase text-[#161c26]">
              Khusus Evaluasi Internal Tim
            </span>
            <p className="mt-1.5 text-sm font-semibold">
              Halaman ini adalah papan kolaborasi tim Capstone (FS, DS, AE, &amp; Owner) untuk mencatat revisi UI/UX prototipe, bukan modul operasional True Fresh Catering.
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-widest uppercase text-[var(--accent-spice)]">
            Papan Rekap Terpusat · Permanen di SQLite + WebP
          </p>
          <h1 className="page-headline mt-1 text-3xl">Review Hub Tim Capstone</h1>
        </div>

        <button
          type="button"
          data-testid="btn-review-hub-pin"
          onClick={() => setReviewDrawerOpen(true)}
          className="rounded-xl bg-[var(--accent-pandan)] px-4 py-2 text-xs font-bold text-[var(--accent-pandan-ink)]"
        >
          {reviewerSession.unlocked
            ? `Buka Laci (${reviewerSession.reviewerName})`
            : 'Verifikasi PIN Reviewer'}
        </button>
      </div>

      {/* Filter Bar */}
      <section className="tone-panel grid grid-cols-1 gap-3 border border-[var(--divider-soft)] p-4 sm:grid-cols-4">
        <select
          value={pageFilter}
          onChange={(e) => setPageFilter(e.target.value)}
          className="rounded-xl border border-[var(--divider-soft)] bg-[var(--surface-canvas)] px-3 py-2 text-xs font-semibold"
        >
          <option value="">Semua Halaman</option>
          {['/', '/orders', '/thermal-studio', '/kitchen', '/finance', '/analytics', '/login'].map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>

        <select
          value={authorFilter}
          onChange={(e) => setAuthorFilter(e.target.value)}
          className="rounded-xl border border-[var(--divider-soft)] bg-[var(--surface-canvas)] px-3 py-2 text-xs font-semibold"
        >
          <option value="">Semua Anggota Tim</option>
          {TEAM_REVIEWERS.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-xl border border-[var(--divider-soft)] bg-[var(--surface-canvas)] px-3 py-2 text-xs font-semibold"
        >
          <option value="">Semua Kategori</option>
          {REVIEW_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-[var(--divider-soft)] bg-[var(--surface-canvas)] px-3 py-2 text-xs font-semibold"
        >
          <option value="">Semua Status</option>
          {REVIEW_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </section>

      {isLoading ? (
        <p className="text-sm text-[var(--ink-muted)]">Memuat daftar revisi...</p>
      ) : (
        <section className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {reviews.map((rev) => {
            const before = rev.attachments.find((a) => a.slotKind === 'before');
            const after = rev.attachments.find((a) => a.slotKind === 'after');
            return (
              <article key={rev.id} className="tone-panel space-y-3 border border-[var(--divider-soft)] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="rounded-md bg-[var(--surface-step-1)] px-2 py-0.5 font-mono text-[11px] font-bold">
                      {rev.pageSlug}
                    </span>
                    <span className="ml-2 text-xs font-bold">{rev.reviewerName}</span>
                    <span className="ml-1.5 text-xs text-[var(--ink-muted)]">· {rev.category}</span>
                  </div>

                  <select
                    aria-label="Ubah status tiket"
                    value={rev.status}
                    onChange={(e) =>
                      updateStatusMut.mutate({ id: rev.id, status: e.target.value as ReviewStatus })
                    }
                    className="rounded-lg border border-[var(--divider-soft)] bg-[var(--surface-step-1)] px-2.5 py-1 text-xs font-bold"
                  >
                    {REVIEW_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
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
                  <div className="grid grid-cols-2 gap-3">
                    {before && (
                      <div className="text-xs">
                        <p className="mb-1 font-bold">BEFORE ({formatBytesCompact(before.byteSize)})</p>
                        <img src={before.filePath} alt="Before" className="h-36 w-full rounded-xl object-cover" />
                      </div>
                    )}
                    {after && (
                      <div className="text-xs">
                        <p className="mb-1 font-bold">AFTER ({formatBytesCompact(after.byteSize)})</p>
                        <img src={after.filePath} alt="After" className="h-36 w-full rounded-xl object-cover" />
                      </div>
                    )}
                  </div>
                )}

                {rev.resolutionNote && (
                  <p className="rounded-lg bg-[var(--surface-tint-emerald)] px-3 py-2 text-xs font-semibold text-[var(--accent-pandan)]">
                    Catatan Penyelesaian: {rev.resolutionNote}
                  </p>
                )}
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
