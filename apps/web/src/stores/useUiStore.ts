import { create } from 'zustand';
import type { TeamReviewer, UserRole } from '@truefresh/shared';

export type ColorSchemePref = 'light dark' | 'light' | 'dark';
export type GuideAudience = 'UMKM' | 'TIM';

export interface AuthUser {
  id: string;
  username: string;
  fullname: string;
  role: UserRole;
  isActive: boolean;
}

const GUIDE_SEEN_KEY = 'tf_guide_seen_v1';
const AUTH_STORAGE_KEY = 'tf_jwt_auth_v1';

interface StoredAuth {
  accessToken: string | null;
  refreshToken: string | null;
  user: AuthUser | null;
}

function getInitialAuth(): StoredAuth {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return { accessToken: null, refreshToken: null, user: null };
    const parsed = JSON.parse(raw) as StoredAuth;
    return {
      accessToken: parsed.accessToken ?? null,
      refreshToken: parsed.refreshToken ?? null,
      user: parsed.user ?? null,
    };
  } catch {
    return { accessToken: null, refreshToken: null, user: null };
  }
}

function persistAuth(auth: StoredAuth): void {
  try {
    if (!auth.accessToken && !auth.refreshToken && !auth.user) {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    } else {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(auth));
    }
  } catch {
    // ignore storage restriction
  }
}

interface UiState {
  colorScheme: ColorSchemePref;
  activeRole: UserRole;
  accessToken: string | null;
  refreshToken: string | null;
  authUser: AuthUser | null;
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
  setAuthSession: (payload: { accessToken: string; refreshToken: string; user: AuthUser }) => void;
  updateAccessToken: (accessToken: string) => void;
  clearAuthSession: () => void;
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

const initialAuth = getInitialAuth();

export const useUiStore = create<UiState>((set, get) => ({
  colorScheme: getInitialColorScheme(),
  activeRole: initialAuth.user?.role ?? 'OWNER',
  accessToken: initialAuth.accessToken,
  refreshToken: initialAuth.refreshToken,
  authUser: initialAuth.user,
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

  setAuthSession: ({ accessToken, refreshToken, user }) => {
    persistAuth({ accessToken, refreshToken, user });
    set({
      accessToken,
      refreshToken,
      authUser: user,
      activeRole: user.role,
    });
  },

  updateAccessToken: (accessToken) => {
    const { refreshToken, authUser } = get();
    persistAuth({ accessToken, refreshToken, user: authUser });
    set({ accessToken });
  },

  clearAuthSession: () => {
    persistAuth({ accessToken: null, refreshToken: null, user: null });
    set({
      accessToken: null,
      refreshToken: null,
      authUser: null,
      activeRole: 'OWNER',
    });
  },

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