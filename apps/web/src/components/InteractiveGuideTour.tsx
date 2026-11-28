import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  Layers,
  MousePointerClick,
  Users,
  X,
} from 'lucide-react';
import { APP_GUIDE_STEPS, getGuideIndexForRoute } from '../lib/guideContent';
import { getSpotlightStepsForRoute } from '../lib/spotlightSteps';
import { useDialogLightDismiss } from '../lib/useDialogLightDismiss';
import { useUiStore } from '../stores/useUiStore';

export function InteractiveGuideTour() {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    isGuideOpen,
    guideAudience,
    guideStepRoute,
    activeRole,
    setActiveRole,
    setGuideAudience,
    closeGuide,
    startSpotlightTour,
  } = useUiStore();

  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [activeIndex, setActiveIndex] = useState(() => getGuideIndexForRoute(location.pathname));

  useDialogLightDismiss(dialogRef, isGuideOpen, closeGuide);

  useEffect(() => {
    if (isGuideOpen) {
      setActiveIndex(getGuideIndexForRoute(guideStepRoute ?? location.pathname));
    }
  }, [isGuideOpen, guideStepRoute, location.pathname]);

  const step = APP_GUIDE_STEPS[activeIndex] ?? APP_GUIDE_STEPS[0];
  const isFirst = activeIndex === 0;
  const isLast = activeIndex === APP_GUIDE_STEPS.length - 1;

  const handleOpenStepRoute = () => {
    // Pastikan halaman target bisa diakses saat user mencoba dari panduan
    if (step.route === '/kitchen' && activeRole !== 'KITCHEN') {
      setActiveRole('KITCHEN');
    } else if (
      step.route !== '/kitchen' &&
      step.route !== '/login' &&
      step.route !== '/review-hub' &&
      activeRole === 'KITCHEN'
    ) {
      setActiveRole('OWNER');
    }
    closeGuide();
    if (location.pathname !== step.route) {
      navigate(step.route);
    }
  };

  return (
    <div className="no-print">
      <dialog
        ref={dialogRef}
        closedby="any"
        aria-labelledby="interactive-guide-title"
        data-testid="interactive-guide-dialog"
        className="tf-dialog"
        style={{ maxInlineSize: 'min(95vw, 840px)' }}
      >
        <div className="flex max-h-[90dvh] flex-col">
          {/* Header Panduan */}
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--divider-soft)] bg-[var(--surface-step-1)] px-5 py-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-pandan-deep)] px-2.5 py-0.5 text-[10px] font-bold tracking-wider uppercase text-[#f6e6b4]">
                  <BookOpen className="h-3 w-3" />
                  Panduan &amp; Alur Aplikasi
                </span>
                <span
                  data-testid="guide-position-badge"
                  className="rounded-full bg-[var(--surface-step-2)] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[var(--ink-muted)]"
                >
                  Halaman {activeIndex + 1} dari {APP_GUIDE_STEPS.length}
                </span>
              </div>
              <h2 id="interactive-guide-title" className="mt-1.5 font-serif text-xl font-bold sm:text-2xl">
                {step.title}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--ink-muted)]">{step.summary}</p>
            </div>

            <div className="flex items-center gap-2">
              <div
                role="group"
                aria-label="Pilih mode pembaca panduan"
                className="inline-flex rounded-xl border border-[var(--divider-soft)] bg-[var(--surface-step-2)] p-1 text-[11px] font-bold"
              >
                <button
                  type="button"
                  data-testid="guide-audience-umkm"
                  aria-pressed={guideAudience === 'UMKM'}
                  onClick={() => setGuideAudience('UMKM')}
                  className={`rounded-lg px-2.5 py-1 transition ${
                    guideAudience === 'UMKM'
                      ? 'bg-[var(--accent-pandan)] text-[var(--accent-pandan-ink)]'
                      : 'text-[var(--ink-muted)]'
                  }`}
                >
                  Untuk UMKM
                </button>
                <button
                  type="button"
                  data-testid="guide-audience-tim"
                  aria-pressed={guideAudience === 'TIM'}
                  onClick={() => setGuideAudience('TIM')}
                  className={`rounded-lg px-2.5 py-1 transition ${
                    guideAudience === 'TIM'
                      ? 'bg-[#161c26] text-amber-300'
                      : 'text-[var(--ink-muted)]'
                  }`}
                >
                  Untuk Tim Capstone
                </button>
              </div>

              <button
                type="button"
                onClick={closeGuide}
                aria-label="Tutup panduan"
                className="rounded-lg p-1.5 text-[var(--ink-muted)] hover:bg-[var(--surface-step-2)] hover:text-[var(--ink-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Stepper Horizontal Alur Halaman */}
          <div className="border-b border-[var(--divider-soft)] bg-[var(--surface-step-2)] px-5 py-2.5">
            <div className="flex flex-wrap gap-1.5">
              {APP_GUIDE_STEPS.map((item, idx) => {
                const isSelected = idx === activeIndex;
                const isCurrentRoute = location.pathname === item.route;
                return (
                  <button
                    key={item.route}
                    type="button"
                    data-testid={`guide-step-pill-${idx}`}
                    onClick={() => setActiveIndex(idx)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                      isSelected
                        ? 'bg-[var(--accent-pandan-deep)] text-[#f6e6b4]'
                        : 'bg-[var(--surface-step-1)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    <span className="font-mono text-[10px] opacity-80">{idx + 1}.</span>
                    <span>{item.shortLabel}</span>
                    {isCurrentRoute && (
                      <span className="rounded bg-amber-400/90 px-1 py-0.2 text-[9px] font-extrabold text-[#161c26]">
                        Aktif
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Isi Panduan Scrollable */}
          <div
            className="flex-1 space-y-4 overflow-y-auto p-5 text-xs"
            data-lenis-prevent="true"
          >
            {guideAudience === 'UMKM' ? (
              <>
                <section className="tone-band border border-[var(--divider-soft)] p-4">
                  <div className="flex items-center gap-2 font-bold text-[var(--accent-pandan)]">
                    <Compass className="h-4 w-4" />
                    <span>Kegunaan Halaman Ini</span>
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-primary)]">
                    {step.umkm.tujuan}
                  </p>
                </section>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <section className="rounded-2xl border border-[var(--divider-soft)] bg-[var(--surface-step-1)] p-4">
                    <div className="flex items-center gap-2 font-bold text-[var(--ink-primary)]">
                      <Layers className="h-4 w-4 text-[var(--accent-pandan)]" />
                      <span>Fitur yang Tersedia di Layar Ini</span>
                    </div>
                    <ul className="mt-2.5 space-y-2 leading-relaxed text-[var(--ink-muted)]">
                      {step.umkm.yangAdaDiHalaman.map((point) => (
                        <li key={point} className="flex items-start gap-2">
                          <span aria-hidden="true" className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-pandan)]" />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </section>

                  <section className="rounded-2xl border border-[var(--divider-soft)] bg-[var(--surface-tint-emerald)] p-4">
                    <div className="flex items-center gap-2 font-bold text-[var(--accent-pandan)]">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Cara Menggunakan Sehari-hari</span>
                    </div>
                    <ol className="mt-2.5 space-y-2 leading-relaxed text-[var(--ink-primary)]">
                      {step.umkm.caraPakai.map((how, i) => (
                        <li key={how} className="flex items-start gap-2">
                          <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-[var(--accent-pandan-deep)] font-mono text-[10px] font-bold text-[#f6e6b4]">
                            {i + 1}
                          </span>
                          <span>{how}</span>
                        </li>
                      ))}
                    </ol>
                  </section>
                </div>
              </>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/60 bg-[#161c26] px-4 py-2.5 text-[#f4f1ea]">
                  <span className="inline-flex items-center gap-2 font-bold text-amber-300">
                    <Users className="h-4 w-4" />
                    <span>Catatan Teknis &amp; Kolaborasi Tim Capstone</span>
                  </span>
                  <span className="rounded bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold text-[#161c26]">
                    {step.ownerDivisions}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <section className="rounded-2xl border border-[var(--divider-soft)] bg-[var(--surface-step-1)] p-4">
                    <p className="font-bold text-[var(--ink-primary)]">Yang Sudah Dibuat di Prototipe</p>
                    <ul className="mt-2.5 space-y-2 leading-relaxed text-[var(--ink-muted)]">
                      {step.tim.sudahDibuat.map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <span aria-hidden="true" className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-pandan)]" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </section>

                  <section className="rounded-2xl border border-[var(--divider-soft)] bg-[var(--surface-step-1)] p-4">
                    <p className="font-bold text-[var(--ink-primary)]">Kontrak API, RBAC &amp; Integrasi</p>
                    <ul className="mt-2.5 space-y-2 leading-relaxed text-[var(--ink-muted)]">
                      {step.tim.kontrakDanAturan.map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <span aria-hidden="true" className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-spice)]" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                </div>

                <section className="rounded-2xl border-l-4 border-amber-400 bg-[var(--surface-tint-spice)] p-4">
                  <p className="font-bold text-[var(--ink-primary)]">Tugas Review Tim di Halaman Ini</p>
                  <p className="mt-1 leading-relaxed text-[var(--ink-primary)]">{step.tim.aksiReview}</p>
                </section>
              </>
            )}
          </div>

          {/* Footer Navigasi Panduan */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--divider-soft)] bg-[var(--surface-step-1)] px-5 py-3.5">
            <button
              type="button"
              disabled={isFirst}
              onClick={() => setActiveIndex((idx) => Math.max(0, idx - 1))}
              data-testid="btn-guide-prev"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--surface-step-2)] px-3.5 py-2 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-45"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Sebelumnya</span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              {location.pathname === step.route && getSpotlightStepsForRoute(step.route).length > 0 && (
                <button
                  type="button"
                  onClick={startSpotlightTour}
                  data-testid="btn-guide-start-spotlight"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/70 bg-amber-400/20 px-3.5 py-2 text-xs font-bold text-[var(--ink-primary)] hover:bg-amber-400/30"
                >
                  <MousePointerClick className="h-3.5 w-3.5 text-[var(--accent-spice)]" />
                  <span>Mulai Tur Klik di Sini</span>
                </button>
              )}

              {location.pathname !== step.route && (
                <button
                  type="button"
                  onClick={handleOpenStepRoute}
                  data-testid="btn-guide-go-route"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--accent-pandan)] bg-[var(--surface-tint-emerald)] px-3.5 py-2 text-xs font-bold text-[var(--accent-pandan)]"
                >
                  <span>Buka Halaman Ini</span>
                </button>
              )}

              {isLast ? (
                <button
                  type="button"
                  onClick={closeGuide}
                  data-testid="btn-guide-finish"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-pandan)] px-4 py-2 text-xs font-bold text-[var(--accent-pandan-ink)]"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Selesai Panduan</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setActiveIndex((idx) => Math.min(APP_GUIDE_STEPS.length - 1, idx + 1))}
                  data-testid="btn-guide-next"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-pandan)] px-4 py-2 text-xs font-bold text-[var(--accent-pandan-ink)]"
                >
                  <span>Lanjut</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </dialog>
    </div>
  );
}
