import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, MousePointerClick, X } from 'lucide-react';
import { getSpotlightStepsForRoute, type SpotlightStep } from '../lib/spotlightSteps';
import { useUiStore } from '../stores/useUiStore';

interface RectBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

function findTopOpenDialog(): Element | null {
  const dialogs = Array.from(
    document.querySelectorAll('dialog[open]:not([data-testid="interactive-guide-dialog"])'),
  );
  return dialogs.length > 0 ? dialogs[dialogs.length - 1] : null;
}

function closeAllNonGuideDialogs(): void {
  const dialogs = Array.from(
    document.querySelectorAll('dialog[open]:not([data-testid="interactive-guide-dialog"])'),
  );
  for (const d of dialogs) {
    if (d instanceof HTMLDialogElement && d.open) {
      d.close();
    }
  }
}

function isStepTargetVisible(step: SpotlightStep): boolean {
  const el = document.querySelector(step.selector) as HTMLElement | null;
  if (!el) return false;

  const enclosingDialog = el.closest('dialog');
  if (step.insideDialog) {
    if (!enclosingDialog || !enclosingDialog.hasAttribute('open')) {
      return false;
    }
  } else if (enclosingDialog && !enclosingDialog.hasAttribute('open')) {
    return false;
  }

  if (el.closest('[inert], [aria-hidden="true"]')) {
    return false;
  }

  const style = window.getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
    return false;
  }

  const r = el.getBoundingClientRect();
  return r.width > 1 && r.height > 1;
}

function findNextVisibleIndex(steps: SpotlightStep[], fromIdx: number): number {
  for (let i = fromIdx; i < steps.length; i += 1) {
    if (isStepTargetVisible(steps[i])) {
      return i;
    }
  }
  return -1;
}

function findPrevVisibleIndex(steps: SpotlightStep[], fromIdx: number): number {
  for (let i = fromIdx; i >= 0; i -= 1) {
    if (isStepTargetVisible(steps[i])) {
      return i;
    }
  }
  return -1;
}

export function SpotlightCoachmarkTour() {
  const location = useLocation();
  const {
    isSpotlightOpen,
    spotlightStepIndex,
    stopSpotlightTour,
    setSpotlightStepIndex,
  } = useUiStore();

  const steps = getSpotlightStepsForRoute(location.pathname);
  const safeIndex = Math.min(spotlightStepIndex, Math.max(0, steps.length - 1));
  const currentStep = steps[safeIndex] ?? null;

  const [targetRect, setTargetRect] = useState<RectBox | null>(null);
  const [portalHost, setPortalHost] = useState<Element | null>(null);
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 800,
  }));

  const prevPathRef = useRef(location.pathname);
  const advanceTimerRef = useRef<number | null>(null);
  const advancePollRef = useRef<number | null>(null);
  const enteredStepAtRef = useRef<number>(Date.now());
  const prevStepKeyRef = useRef<string>('');
  const autoSkippedStepRef = useRef<string | null>(null);
  const prevWasInsideDialogRef = useRef<boolean>(false);
  const prevSpotlightOpenRef = useRef<boolean>(false);
  const latestTourRef = useRef({
    steps,
    safeIndex,
    setSpotlightStepIndex,
    stopSpotlightTour,
  });
  latestTourRef.current = {
    steps,
    safeIndex,
    setSpotlightStepIndex,
    stopSpotlightTour,
  };

  // Sinkronkan timestamp masuk step saat render agar updatePosition / interval tidak memakai timestamp lama
  const currentStepKey = isSpotlightOpen && currentStep ? `${location.pathname}:${safeIndex}:${currentStep.id}` : '';
  if (prevStepKeyRef.current !== currentStepKey) {
    prevStepKeyRef.current = currentStepKey;
    enteredStepAtRef.current = Date.now();
    autoSkippedStepRef.current = null;
  }

  useEffect(() => {
    const justOpened = !prevSpotlightOpenRef.current && isSpotlightOpen;
    prevSpotlightOpenRef.current = isSpotlightOpen;
    enteredStepAtRef.current = Date.now();
    autoSkippedStepRef.current = null;

    if (isSpotlightOpen && currentStep) {
      if (prevWasInsideDialogRef.current && !currentStep.insideDialog) {
        closeAllNonGuideDialogs();
      }
      prevWasInsideDialogRef.current = Boolean(currentStep.insideDialog);

      if (justOpened && !isStepTargetVisible(currentStep)) {
        const firstVisible = findNextVisibleIndex(latestTourRef.current.steps, latestTourRef.current.safeIndex + 1);
        if (firstVisible !== -1) {
          latestTourRef.current.setSpotlightStepIndex(firstVisible);
        } else {
          latestTourRef.current.stopSpotlightTour();
        }
      }
    } else {
      prevWasInsideDialogRef.current = false;
    }
  }, [isSpotlightOpen, currentStep]);

  const clearAdvanceTimer = useCallback(() => {
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    if (advancePollRef.current !== null) {
      window.clearInterval(advancePollRef.current);
      advancePollRef.current = null;
    }
  }, []);

  const pollToStepOrNextVisible = useCallback(
    (targetIdx: number) => {
      clearAdvanceTimer();
      const targetStep = latestTourRef.current.steps[targetIdx];
      if (!targetStep) {
        latestTourRef.current.stopSpotlightTour();
        return;
      }
      if (isStepTargetVisible(targetStep)) {
        latestTourRef.current.setSpotlightStepIndex(targetIdx);
        return;
      }

      const startedAt = Date.now();
      advancePollRef.current = window.setInterval(() => {
        const {
          steps: liveSteps,
          setSpotlightStepIndex: goToStep,
          stopSpotlightTour: finishTour,
        } = latestTourRef.current;
        const candidate = liveSteps[targetIdx];
        if (candidate && isStepTargetVisible(candidate)) {
          clearAdvanceTimer();
          goToStep(targetIdx);
          return;
        }
        if (Date.now() - startedAt >= 1800) {
          clearAdvanceTimer();
          const fallbackIdx = findNextVisibleIndex(liveSteps, targetIdx);
          if (fallbackIdx !== -1) {
            goToStep(fallbackIdx);
          } else {
            finishTour();
          }
        }
      }, 90);
    },
    [clearAdvanceTimer],
  );

  // Tutup tur otomatis jika user berpindah ke rute halaman lain
  useEffect(() => {
    if (prevPathRef.current !== location.pathname) {
      prevPathRef.current = location.pathname;
      clearAdvanceTimer();
      if (isSpotlightOpen) {
        stopSpotlightTour();
      }
    }
  }, [location.pathname, isSpotlightOpen, stopSpotlightTour, clearAdvanceTimer]);

  // Tutup saat menekan tombol Escape
  useEffect(() => {
    if (!isSpotlightOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        clearAdvanceTimer();
        stopSpotlightTour();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isSpotlightOpen, stopSpotlightTour, clearAdvanceTimer]);

  // Lacak posisi elemen target dan pilih host Top-Layer (<dialog open>) bila pop-up sedang terbuka
  useEffect(() => {
    if (!isSpotlightOpen || !currentStep) {
      setTargetRect(null);
      setPortalHost(null);
      return;
    }

    let scrolledStepId = '';
    const updatePosition = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });

      const activeDialog = findTopOpenDialog();
      const nextHost = currentStep.insideDialog && activeDialog ? activeDialog : document.body;
      setPortalHost((prev) => (prev === nextHost ? prev : nextHost));

      if (!isStepTargetVisible(currentStep)) {
        setTargetRect(null);
        if (
          advancePollRef.current !== null ||
          advanceTimerRef.current !== null ||
          currentStep.id === 'login-switch-kitchen' ||
          currentStep.id === 'login-switch-owner'
        ) {
          return;
        }
        if (
          Date.now() - enteredStepAtRef.current >= 850 &&
          autoSkippedStepRef.current !== currentStep.id
        ) {
          autoSkippedStepRef.current = currentStep.id;
          const {
            steps: liveSteps,
            safeIndex: liveIndex,
            setSpotlightStepIndex: goToStep,
            stopSpotlightTour: finishTour,
          } = latestTourRef.current;
          const nextVisible = findNextVisibleIndex(liveSteps, liveIndex + 1);
          if (nextVisible !== -1) {
            goToStep(nextVisible);
          } else {
            finishTour();
          }
        }
        return;
      }

      const el = document.querySelector(currentStep.selector) as HTMLElement | null;
      if (!el) {
        setTargetRect(null);
        return;
      }
      if (scrolledStepId !== currentStep.id) {
        scrolledStepId = currentStep.id;
        el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
      }
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) {
        setTargetRect(null);
        return;
      }
      setTargetRect({
        top: Math.max(4, r.top - 6),
        left: Math.max(4, r.left - 6),
        width: r.width + 12,
        height: r.height + 12,
      });
    };

    updatePosition();
    const pollId = window.setInterval(updatePosition, 160);
    const obs = new MutationObserver(updatePosition);
    obs.observe(document.body, { childList: true, subtree: true, attributes: true });
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);

    return () => {
      window.clearInterval(pollId);
      obs.disconnect();
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [isSpotlightOpen, currentStep]);

  // Auto-advance saat pengguna mengklik tombol yang sedang disorot (delegasi dokumen agar aktif instan di 0ms)
  useEffect(() => {
    if (!isSpotlightOpen || !currentStep || !currentStep.requireClick) return;
    let handled = false;

    const handleDocClick = (event: MouseEvent) => {
      if (handled) return;
      const targetNode = event.target instanceof Element ? event.target : null;
      const matchedTarget = targetNode?.closest(currentStep.selector) ?? null;
      if (!matchedTarget) return;

      if (
        matchedTarget instanceof HTMLButtonElement &&
        matchedTarget.type === 'submit' &&
        matchedTarget.form &&
        !matchedTarget.form.checkValidity()
      ) {
        return;
      }

      handled = true;
      clearAdvanceTimer();
      const nextStep = steps[safeIndex + 1];

      const advanceToNextVisible = (fromIdx: number) => {
        const nextIdx = findNextVisibleIndex(steps, fromIdx);
        if (nextIdx !== -1) {
          setSpotlightStepIndex(nextIdx);
        } else {
          stopSpotlightTour();
        }
      };

      if (!nextStep) {
        advanceTimerRef.current = window.setTimeout(() => {
          stopSpotlightTour();
        }, 340);
        return;
      }

      if (currentStep.insideDialog && !nextStep.insideDialog) {
        const startedAt = Date.now();
        advancePollRef.current = window.setInterval(() => {
          const dialogStillOpen = Boolean(findTopOpenDialog());
          const timedOut = Date.now() - startedAt >= 1200;
          if (!dialogStillOpen || timedOut) {
            clearAdvanceTimer();
            advanceToNextVisible(safeIndex + 1);
          }
        }, 120);
        return;
      }

      if (!currentStep.insideDialog && nextStep.insideDialog) {
        advanceTimerRef.current = window.setTimeout(() => {
          if (findTopOpenDialog()) {
            setSpotlightStepIndex(safeIndex + 1);
          } else {
            advanceToNextVisible(safeIndex + 1);
          }
        }, 420);
        return;
      }

      pollToStepOrNextVisible(safeIndex + 1);
    };

    document.addEventListener('click', handleDocClick, true);

    return () => {
      document.removeEventListener('click', handleDocClick, true);
      clearAdvanceTimer();
    };
  }, [
    isSpotlightOpen,
    currentStep,
    safeIndex,
    steps,
    setSpotlightStepIndex,
    stopSpotlightTour,
    clearAdvanceTimer,
    pollToStepOrNextVisible,
  ]);

  if (!isSpotlightOpen || !currentStep || typeof document === 'undefined') return null;

  const advanceManually = () => {
    clearAdvanceTimer();
    const nextStep = steps[safeIndex + 1];
    if (!nextStep) {
      stopSpotlightTour();
      return;
    }

    // Jika step saat ini adalah tombol flip/toggle di halaman yang sama (mis. /login),
    // picu perpindahan panel agar step berikutnya (2 dari 3) tidak terlewat.
    if (
      !isStepTargetVisible(nextStep) &&
      (currentStep.id === 'login-switch-kitchen' || currentStep.id === 'login-switch-owner')
    ) {
      const triggerEl = document.querySelector(currentStep.selector);
      if (triggerEl instanceof HTMLElement) {
        triggerEl.click();
      }
      pollToStepOrNextVisible(safeIndex + 1);
      return;
    }

    const nextIdx = findNextVisibleIndex(steps, safeIndex + 1);
    if (nextIdx !== -1) {
      setSpotlightStepIndex(nextIdx);
      return;
    }
    stopSpotlightTour();
  };

  const rewindManually = () => {
    clearAdvanceTimer();
    const prevStep = steps[safeIndex - 1];
    if (
      prevStep &&
      !isStepTargetVisible(prevStep) &&
      (prevStep.id === 'login-switch-kitchen' || prevStep.id === 'login-switch-owner')
    ) {
      const reverseSelector =
        prevStep.id === 'login-switch-kitchen'
          ? '[data-testid="switch-to-owner-login"]'
          : '[data-testid="switch-to-kitchen-login"]';
      const triggerEl = document.querySelector(reverseSelector);
      if (triggerEl instanceof HTMLElement) {
        triggerEl.click();
      }
      pollToStepOrNextVisible(safeIndex - 1);
      return;
    }
    const prevIdx = findPrevVisibleIndex(steps, safeIndex - 1);
    if (prevIdx !== -1) {
      setSpotlightStepIndex(prevIdx);
    }
  };

  const hasPrevVisible = safeIndex > 0;
  const hasNextVisible =
    safeIndex < steps.length - 1 &&
    (findNextVisibleIndex(steps, safeIndex + 1) !== -1 ||
      currentStep.id === 'login-switch-kitchen' ||
      currentStep.id === 'login-switch-owner');
  const isLast = safeIndex === steps.length - 1 || !hasNextVisible;

  // Hitung koordinat 4 panel scrim agar lubang target benar-benar bisa diklik
  const topH = targetRect ? Math.max(0, targetRect.top) : viewport.h;
  const leftW = targetRect ? Math.max(0, targetRect.left) : 0;
  const rightLeft = targetRect ? Math.min(viewport.w, targetRect.left + targetRect.width) : viewport.w;
  const bottomTop = targetRect ? Math.min(viewport.h, targetRect.top + targetRect.height) : viewport.h;

  // Posisi kartu coachmark otomatis (bawah target -> atas target -> tengah) dengan batas aman viewport
  const cardWidth = Math.min(360, viewport.w - 24);
  const estCardHeight = 250;
  let cardTop = Math.max(16, (viewport.h - estCardHeight) / 2);
  let cardLeft = Math.max(12, (viewport.w - cardWidth) / 2);

  if (targetRect) {
    const spaceBelow = viewport.h - (targetRect.top + targetRect.height) - 16;
    const spaceAbove = targetRect.top - 16;
    if (spaceBelow >= estCardHeight) {
      cardTop = targetRect.top + targetRect.height + 12;
    } else if (spaceAbove >= estCardHeight) {
      cardTop = Math.max(12, targetRect.top - estCardHeight - 12);
    } else if (spaceBelow >= spaceAbove) {
      cardTop = Math.min(viewport.h - estCardHeight - 12, targetRect.top + targetRect.height + 10);
    } else {
      cardTop = 12;
    }
    const desiredLeft = targetRect.left;
    cardLeft = Math.max(12, Math.min(viewport.w - cardWidth - 12, desiredLeft));
  }

  const resolvedHost = currentStep.insideDialog
    ? portalHost &&
      portalHost.isConnected &&
      portalHost !== document.body &&
      portalHost.hasAttribute('open')
      ? portalHost
      : (findTopOpenDialog() ?? document.body)
    : document.body;

  const layer = (
    <div className="no-print" data-testid="spotlight-tour-layer">
      {/* 4 Panel Scrim Penutup Area Luar Target */}
      {targetRect ? (
        <>
          <div
            aria-hidden="true"
            className="fixed top-0 left-0 right-0 z-[60] bg-black/55"
            style={{ height: `${topH}px` }}
          />
          <div
            aria-hidden="true"
            className="fixed left-0 z-[60] bg-black/55"
            style={{
              top: `${topH}px`,
              width: `${leftW}px`,
              height: `${Math.max(0, bottomTop - topH)}px`,
            }}
          />
          <div
            aria-hidden="true"
            className="fixed right-0 z-[60] bg-black/55"
            style={{
              top: `${topH}px`,
              left: `${rightLeft}px`,
              height: `${Math.max(0, bottomTop - topH)}px`,
            }}
          />
          <div
            aria-hidden="true"
            className="fixed bottom-0 left-0 right-0 z-[60] bg-black/55"
            style={{ top: `${bottomTop}px` }}
          />
          {/* Bingkai Sorotan Non-Blocking */}
          <div
            aria-hidden="true"
            data-testid="spotlight-highlight-ring"
            className="pointer-events-none fixed z-[60] rounded-xl border-2 border-amber-400"
            style={{
              top: `${targetRect.top}px`,
              left: `${targetRect.left}px`,
              width: `${targetRect.width}px`,
              height: `${targetRect.height}px`,
            }}
          />
        </>
      ) : (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-[60] bg-black/55"
        />
      )}

      {/* Kartu Coachmark Interaktif */}
      <div
        role="dialog"
        aria-modal="false"
        aria-labelledby="spotlight-coachmark-title"
        data-testid="spotlight-coachmark-card"
        className="fixed z-[61] rounded-2xl border-2 border-amber-400 bg-[#161c26] p-4 text-[#f4f1ea] shadow-2xl"
        style={{
          top: `${cardTop}px`,
          left: `${cardLeft}px`,
          width: `${cardWidth}px`,
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <span
            data-testid="spotlight-step-badge"
            className="inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider uppercase text-[#161c26]"
          >
            <MousePointerClick className="h-3 w-3" />
            <span>
              Tur Klik: {safeIndex + 1} dari {steps.length}
            </span>
          </span>

          <button
            type="button"
            onClick={() => {
              clearAdvanceTimer();
              stopSpotlightTour();
            }}
            aria-label="Tutup tur interaktif"
            className="rounded-lg p-1 text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <h3 id="spotlight-coachmark-title" className="mt-2.5 font-serif text-lg font-bold text-amber-200">
          {currentStep.title}
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-slate-200">
          {currentStep.purpose}
        </p>

        {currentStep.requireClick && (
          <p
            data-testid="spotlight-action-hint"
            className="mt-2.5 rounded-lg border border-amber-400/50 bg-amber-400/15 px-2.5 py-1.5 text-[11px] font-bold text-amber-300"
          >
            Aksi: Klik elemen yang disorot terang di layar untuk lanjut otomatis.
          </p>
        )}

        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-700 pt-3">
          <button
            type="button"
            data-testid="btn-spotlight-skip"
            onClick={() => {
              clearAdvanceTimer();
              stopSpotlightTour();
            }}
            className="rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 hover:bg-white/10 hover:text-white"
          >
            Lewati
          </button>

          <div className="flex items-center gap-1.5">
            {hasPrevVisible && (
              <button
                type="button"
                data-testid="btn-spotlight-prev"
                onClick={rewindManually}
                className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-white/20"
              >
                <ArrowLeft className="h-3 w-3" />
                <span>Sebelumnya</span>
              </button>
            )}

            {isLast ? (
              <button
                type="button"
                data-testid="btn-spotlight-next"
                onClick={() => {
                  clearAdvanceTimer();
                  stopSpotlightTour();
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-amber-400 px-3 py-1.5 text-[11px] font-extrabold text-[#161c26] hover:bg-amber-300"
              >
                <CheckCircle2 className="h-3 w-3" />
                <span>Selesai</span>
              </button>
            ) : (
              <button
                type="button"
                data-testid="btn-spotlight-next"
                onClick={advanceManually}
                className="inline-flex items-center gap-1 rounded-lg bg-amber-400 px-3 py-1.5 text-[11px] font-extrabold text-[#161c26] hover:bg-amber-300"
              >
                <span>{currentStep.requireClick ? 'Lanjut Tanpa Klik' : 'Lanjut'}</span>
                <ArrowRight className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(layer, resolvedHost);
}
