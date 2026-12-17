import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Eye, EyeOff, KeyRound, MousePointerClick, User, UtensilsCrossed } from 'lucide-react';
import { apiFetch } from '../lib/apiClient';
import { useUiStore, type AuthUser } from '../stores/useUiStore';
import { FloatingReviewDrawer } from '../components/FloatingReviewDrawer';
import '../styles/login-craft.css';

interface AuthLoginResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

export function LoginPage() {
  const navigate = useNavigate();
  const {
    setAuthSession,
    showToast,
    openGuide,
    startSpotlightTour,
    hasSeenGuide,
    markGuideSeen,
  } = useUiStore();
  const [isKitchenMode, setIsKitchenMode] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Owner Form
  const [ownerUsername, setOwnerUsername] = useState('owner');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [showOwnerPass, setShowOwnerPass] = useState(false);

  // Kitchen Form
  const [kitchenUsername, setKitchenUsername] = useState('dapur');
  const [kitchenShift, setKitchenShift] = useState('Shift Subuh & Pagi WITA');
  const [kitchenPin, setKitchenPin] = useState('');

  const fillDemoOwner = () => {
    setErrorMsg(null);
    setOwnerUsername('owner');
    setOwnerPassword('TrueFreshOwner2026!');
    showToast('Akun demo Owner diisi. Klik "Buka Dashboard Owner" untuk login JWT.');
  };

  const fillDemoKitchen = () => {
    setErrorMsg(null);
    setKitchenUsername('dapur');
    setKitchenPin('DapurTrueFresh2026!');
    showToast('Akun demo Dapur diisi. Klik "Masuk Layar Dapur" untuk login JWT.');
  };

  const handleSubmit = async (e: FormEvent, role: 'OWNER' | 'KITCHEN') => {
    e.preventDefault();
    if (isSubmitting) return;

    setErrorMsg(null);
    const username = (role === 'OWNER' ? ownerUsername : kitchenUsername).trim();
    const password = role === 'OWNER' ? ownerPassword : kitchenPin;
    setIsSubmitting(true);

    try {
      const authData = await apiFetch<AuthLoginResponse>('/api/v1/authentications', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });

      setAuthSession({
        accessToken: authData.accessToken,
        refreshToken: authData.refreshToken,
        user: authData.user,
      });

      showToast(`Masuk sebagai ${authData.user.fullname} (${authData.user.role})`);
      navigate(authData.user.role === 'KITCHEN' ? '/kitchen' : '/');
    } catch (jwtErr) {
      // Tetap di halaman /login dan tampilkan pesan error tanpa fallback login-sim
      const message = (jwtErr as Error).message || 'Username atau kata sandi salah.';
      setErrorMsg(message);
      showToast(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="login-stage">
      <header className="login-topbar">
        <div className="login-topbar-brand">
          <span>True Fresh Catering Bali - Portal Akses Owner & Dapur</span>
        </div>
        <div className="login-topbar-actions">
          <button
            type="button"
            data-testid="btn-login-start-spotlight"
            onClick={startSpotlightTour}
            className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/70 bg-amber-400/20 px-3 py-1 font-bold text-[#0f2922] transition hover:bg-amber-400/30"
          >
            <MousePointerClick className="h-3.5 w-3.5 text-[#b45309]" />
            <span>Tur Klik</span>
          </button>
          <button
            type="button"
            data-testid="btn-login-open-guide"
            onClick={() => openGuide({ audience: 'UMKM', route: '/login' })}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#047857] bg-[#ecfdf5] px-3 py-1 font-bold text-[#047857] transition hover:opacity-90"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>Panduan & Tutorial</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="px-1 font-semibold text-[#064e3b] underline underline-offset-4 hover:text-[#047857]"
          >
            Lewati ke Dashboard →
          </button>
        </div>
      </header>

      <div className={`auth-card ${isKitchenMode ? 'active' : ''}`}>
        <div className="curved-shape" aria-hidden="true" />
        <div className="curved-shape2" aria-hidden="true" />

        {/* Banner Sambutan Khusus Layar Kecil (< 900px) */}
        <div className="mobile-hero-banner">
          <p className="craft-eyebrow">{isKitchenMode ? 'PRODUKSI DAPUR' : 'TRUE FRESH BALI'}</p>
          <h2 className="gold-heading">
            {isKitchenMode ? (
              <>
                Fokus <em>Masak!</em>
              </>
            ) : (
              <>
                Selamat <em>Datang</em>
              </>
            )}
          </h2>
          <p className="max-w-[34rem] text-[13px] leading-relaxed text-[#f8f7f4]/90">
            {isKitchenMode
              ? 'Tampilan bersih berhuruf besar: total porsi paket aktif dan catatan alergi tanpa angka keuangan.'
              : 'Kelola rekap chat WhatsApp, stiker thermal 70x50mm, dan pembukuan pasar tanpa lelah larut malam.'}
          </p>
        </div>

        {/* Panel Kiri Default: Masuk Owner */}
        <div
          className="form-box login"
          aria-hidden={isKitchenMode}
          // @ts-expect-error React 19 boolean inert attribute
          inert={isKitchenMode ? '' : undefined}
        >
          <div className="form-inner">
            <p className="craft-eyebrow anim">MEJA KENDALI OWNER</p>
            <h1 className="form-title anim">Masuk Owner</h1>
            <form onSubmit={(e) => handleSubmit(e, 'OWNER')}>
              <div className="craft-input-box anim">
                <input
                  id="owner-user"
                  type="text"
                  placeholder=" "
                  required
                  value={ownerUsername}
                  onChange={(e) => setOwnerUsername(e.target.value)}
                />
                <label htmlFor="owner-user">Username Owner</label>
                <User className="field-icon h-4 w-4" />
              </div>

              <div className="craft-input-box anim">
                <input
                  id="owner-pass"
                  type={showOwnerPass ? 'text' : 'password'}
                  placeholder=" "
                  required
                  value={ownerPassword}
                  onChange={(e) => setOwnerPassword(e.target.value)}
                />
                <label htmlFor="owner-pass">Kata Sandi</label>
                <button
                  type="button"
                  onClick={() => setShowOwnerPass((v) => !v)}
                  aria-label="Tampilkan sandi"
                  className="field-icon pointer-events-auto cursor-pointer border-0 bg-transparent p-0"
                >
                  {showOwnerPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                data-testid="btn-login-owner-submit"
                className="btn-submit-craft anim"
              >
                {isSubmitting ? 'Memproses...' : 'Buka Dashboard Owner'}
              </button>

              <button
                type="button"
                onClick={fillDemoOwner}
                className="anim mt-2.5 w-full rounded-xl border border-[#047857]/40 bg-[#ecfdf5] py-2 text-xs font-bold text-[#047857] transition hover:bg-[#d1fae5]"
              >
                Isi Akun Demo Owner
              </button>

              {errorMsg && !isKitchenMode && (
                <p
                  role="alert"
                  className="mt-2.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-center text-xs font-semibold text-rose-600"
                >
                  {errorMsg}
                </p>
              )}
            </form>

            <p className="anim mt-5 text-center text-[13.5px] text-[#526861]">
              Akses tim masak?{' '}
              <button
                type="button"
                className="switch-btn-craft"
                onClick={() => {
                  setErrorMsg(null);
                  setIsKitchenMode(true);
                }}
                data-testid="switch-to-kitchen-login"
              >
                Beralih ke Mode Dapur
              </button>
            </p>
          </div>
        </div>

        {/* Panel Editorial Kanan Default: Sambutan Owner */}
        <div className="info-content login" aria-hidden={isKitchenMode}>
          <p className="craft-eyebrow anim">TRUE FRESH BALI</p>
          <h2 className="gold-heading anim">
            Selamat <em>Datang</em>
          </h2>
          <p className="anim max-w-[300px] text-[15px] leading-relaxed">
            Kelola rekap chat WhatsApp, stiker thermal 70x50mm, dan pembukuan pasar tanpa lelah larut malam.
          </p>
        </div>

        {/* Panel Editorial Kiri Active: Sambutan Dapur */}
        <div className="info-content register" aria-hidden={!isKitchenMode}>
          <p className="craft-eyebrow anim">PRODUKSI DAPUR</p>
          <h2 className="gold-heading anim">
            Fokus <em>Masak!</em>
          </h2>
          <p className="anim max-w-[300px] text-[15px] leading-relaxed">
            Tampilan bersih berhuruf besar: total porsi paket aktif dan catatan alergi tanpa angka keuangan.
          </p>
        </div>

        {/* Panel Kanan Active: Masuk Tim Dapur */}
        <div
          className="form-box register"
          aria-hidden={!isKitchenMode}
          // @ts-expect-error React 19 boolean inert attribute
          inert={!isKitchenMode ? '' : undefined}
        >
          <div className="form-inner">
            <p className="craft-eyebrow anim">TABLET DAPUR WITA</p>
            <h2 className="form-title anim">Masuk Dapur</h2>
            <form onSubmit={(e) => handleSubmit(e, 'KITCHEN')}>
              <div className="craft-input-box anim">
                <input
                  id="kitchen-user"
                  type="text"
                  placeholder=" "
                  required
                  value={kitchenUsername}
                  onChange={(e) => setKitchenUsername(e.target.value)}
                />
                <label htmlFor="kitchen-user">Username Staf Dapur</label>
                <UtensilsCrossed className="field-icon h-4 w-4" />
              </div>

              <div className="craft-input-box anim">
                <input
                  id="kitchen-shift"
                  type="text"
                  placeholder=" "
                  required
                  value={kitchenShift}
                  onChange={(e) => setKitchenShift(e.target.value)}
                />
                <label htmlFor="kitchen-shift">Shift Operasional</label>
              </div>

              <div className="craft-input-box anim">
                <input
                  id="kitchen-pin"
                  type="password"
                  placeholder=" "
                  required
                  value={kitchenPin}
                  onChange={(e) => setKitchenPin(e.target.value)}
                />
                <label htmlFor="kitchen-pin">Kata Sandi Dapur</label>
                <KeyRound className="field-icon h-4 w-4" />
              </div>

              <button type="submit" disabled={isSubmitting} className="btn-submit-craft anim">
                {isSubmitting ? 'Memproses...' : 'Masuk Layar Dapur'}
              </button>

              <button
                type="button"
                onClick={fillDemoKitchen}
                className="anim mt-2.5 w-full rounded-xl border border-[#047857]/40 bg-[#ecfdf5] py-2 text-xs font-bold text-[#047857] transition hover:bg-[#d1fae5]"
              >
                Isi Akun Demo Dapur
              </button>

              {errorMsg && isKitchenMode && (
                <p
                  role="alert"
                  className="mt-2.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-center text-xs font-semibold text-rose-600"
                >
                  {errorMsg}
                </p>
              )}
            </form>

            <p className="anim mt-5 text-center text-[13.5px] text-[#526861]">
              Kembali ke pengelola?{' '}
              <button
                type="button"
                className="switch-btn-craft"
                onClick={() => {
                  setErrorMsg(null);
                  setIsKitchenMode(false);
                }}
                data-testid="switch-to-owner-login"
              >
                Kembali ke Mode Owner
              </button>
            </p>
          </div>
        </div>
      </div>

      {!hasSeenGuide && (
        <section
          data-testid="login-onboarding-strip"
          className="login-onboarding-floating flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs"
        >
          <div className="min-w-0">
            <p className="font-bold text-[#0f2922]">Baru pertama kali membuka prototipe?</p>
            <p className="text-[#4a6158]">
              Pelajari alur lengkap dari Login sampai Cetak Resi Thermal dan rincian pembagian fitur Tim Capstone.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={startSpotlightTour}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/70 bg-amber-400/20 px-3 py-1.5 font-bold text-[#0f2922]"
            >
              <MousePointerClick className="h-3.5 w-3.5 text-[#b45309]" />
              <span>Mulai Tur Klik</span>
            </button>
            <button
              type="button"
              onClick={() => openGuide({ audience: 'UMKM', route: '/login' })}
              className="rounded-lg bg-[#064e3b] px-3 py-1.5 font-bold text-[#f6e6b4]"
            >
              Panduan UMKM
            </button>
            <button
              type="button"
              onClick={() => openGuide({ audience: 'TIM', route: '/login' })}
              className="rounded-lg bg-[#161c26] px-3 py-1.5 font-bold text-amber-300"
            >
              Panduan Tim Capstone
            </button>
            <button
              type="button"
              onClick={markGuideSeen}
              className="rounded-lg px-2 py-1.5 font-semibold text-[#526861] hover:text-[#0f2922]"
            >
              Tutup
            </button>
          </div>
        </section>
      )}

      <FloatingReviewDrawer />
    </div>
  );
}