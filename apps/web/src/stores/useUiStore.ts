import { create } from 'zustand';
import type { TeamReviewer, UserRole } from '@truefresh/shared';

export type ColorSchemePref = 'light dark' | 'light' | 'dark';
export type GuideAudience = 'UMKM' | 'TIM';

const GUIDE_SEEN_KEY = 'tf_guide_seen_v1';

interface UiState {
  colorScheme: ColorSchemePref;
  activeRole: UserRole;
  isReviewDrawerOpen: boolean;
  isGuideOpen: boolean;
  guideAudience: GuideAudience;
  guideStepRoute: string | null;
  hasSeenGuide: boolean;
  isSpotlightOpen: boolean;
  spotlightStepIndex: number;
  reviewerSession: {
    unlocked: boolean;
    reviewerName: TeamReviewer | null;
  };
  toastMessage: string | null;
  setColorScheme: (pref: ColorSchemePref) => void;
  setActiveRole: (role: UserRole) => void;
  setReviewDrawerOpen: (open: boolean) => void;
  openGuide: (opts?: { audience?: GuideAudience; route?: string }) => void;
  closeGuide: () => void;
  setGuideAudience: (audience: GuideAudience) => void;
  markGuideSeen: () => void;
  startSpotlightTour: () => void;
  stopSpotlightTour: () => void;
  setSpotlightStepIndex: (idx: number) => void;
  setReviewerSession: (unlocked: boolean, reviewerName: TeamReviewer | null) => void;
  showToast: (msg: string) => void;
}

function getInitialColorScheme(): ColorSchemePref {
  try {
    const saved = localStorage.getItem('color-scheme');
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore storage restriction
  }
  return 'light dark';
}

function getInitialGuideSeen(): boolean {
  try {
    return localStorage.getItem(GUIDE_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

function persistGuideSeen(): void {
  try {
    localStorage.setItem(GUIDE_SEEN_KEY, '1');
  } catch {
    // ignore storage restriction
  }
}

export const useUiStore = create<UiState>((set) => ({
  colorScheme: getInitialColorScheme(),
  activeRole: 'OWNER',
  isReviewDrawerOpen: false,
  isGuideOpen: false,
  guideAudience: 'UMKM',
  guideStepRoute: null,
  hasSeenGuide: getInitialGuideSeen(),
  isSpotlightOpen: false,
  spotlightStepIndex: 0,
  reviewerSession: {
    unlocked: false,
    reviewerName: null,
  },
  toastMessage: null,

  setColorScheme: (pref) => {
    try {
      const meta = document.querySelector('meta[name="color-scheme"]');
      if (meta) meta.setAttribute('content', pref);
      if (pref === 'light dark') {
        localStorage.removeItem('color-scheme');
      } else {
        localStorage.setItem('color-scheme', pref);
      }
    } catch {
      // ignore
    }
    set({ colorScheme: pref });
  },

  setActiveRole: (role) => set({ activeRole: role }),
  setReviewDrawerOpen: (open) => set({ isReviewDrawerOpen: open }),

  openGuide: (opts) =>
    set((s) => ({
      isGuideOpen: true,
      guideAudience: opts?.audience ?? s.guideAudience,
      guideStepRoute: opts?.route ?? null,
    })),

  closeGuide: () => {
    persistGuideSeen();
    set({ isGuideOpen: false, hasSeenGuide: true });
  },

  setGuideAudience: (audience) => set({ guideAudience: audience }),

  markGuideSeen: () => {
    persistGuideSeen();
    set({ hasSeenGuide: true });
  },

  startSpotlightTour: () => {
    persistGuideSeen();
    set({
      isGuideOpen: false,
      hasSeenGuide: true,
      isSpotlightOpen: true,
      spotlightStepIndex: 0,
    });
  },

  stopSpotlightTour: () => set({ isSpotlightOpen: false, spotlightStepIndex: 0 }),

  setSpotlightStepIndex: (idx) => set({ spotlightStepIndex: Math.max(0, idx) }),

  setReviewerSession: (unlocked, reviewerName) => set({ reviewerSession: { unlocked, reviewerName } }),
  showToast: (msg) => {
    set({ toastMessage: msg });
    setTimeout(() => {
      set((s) => (s.toastMessage === msg ? { toastMessage: null } : s));
    }, 3600);
  },
}));
