import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Eye, EyeOff, KeyRound, MousePointerClick, User, UtensilsCrossed } from 'lucide-react';
import { apiFetch } from '../lib/apiClient';
import { useUiStore } from '../stores/useUiStore';
import { FloatingReviewDrawer } from '../components/FloatingReviewDrawer';
import '../styles/login-craft.css';

export function LoginPage() {
  const navigate = useNavigate();
  const { setActiveRole, showToast, openGuide, startSpotlightTour, hasSeenGuide, markGuideSeen } = useUiStore();
  const [isKitchenMode, setIsKitchenMode] = useState(false);

  // Owner Form
  const [ownerUsername, setOwnerUsername] = useState('Simri - Owner');
  const [ownerPassword, setOwnerPassword] = useState('truefresh2026');
  const [showOwnerPass, setShowOwnerPass] = useState(false);

  // Kitchen Form
  const [kitchenUsername, setKitchenUsername] = useState('Tim Masak Dapur');
  const [kitchenShift, setKitchenShift] = useState('Shift Subuh & Pagi WITA');
  const [kitchenPin, setKitchenPin] = useState('dapur2026');

  const handleSubmit = async (e: FormEvent, role: 'OWNER' | 'KITCHEN') => {
    e.preventDefault();
    const name = role === 'OWNER' ? ownerUsername : kitchenUsername;
    try {
      await apiFetch('/api/v1/auth/login-sim', {
        method: 'POST',
        body: JSON.stringify({ role, name }),
      });
      setActiveRole(role);
      showToast(`Masuk sebagai ${name} (${role})`);
      navigate(role === 'KITCHEN' ? '/kitchen' : '/');
    } catch (err) {
      showToast((err as Error).message);
    }
  };

  return (
    <div className="login-stage">
      <header className="login-topbar">
        <div className="login-topbar-brand">
          <span>True Fresh Catering Bali - Portal Akses Owner &amp; Dapur</span>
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
            <span>Panduan &amp; Tutorial</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="px-1 font-semibold text-[#064e3b] underline underline-offset-4 hover:text-[#047857]"
          >
            Lewati ke Dashboard &rarr;
          </button>
        </div>
      </header>

      <div className={`auth-card ${isKitchenMode ? 'active' : ''}`}>
        <div className="emerald-gold-edge" aria-hidden="true" />
        <div className="emerald-curtain" aria-hidden="true" />
        <div className="ivory-gold-edge" aria-hidden="true" />
        <div className="ivory-curtain" aria-hidden="true" />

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
                <label htmlFor="owner-user">Nama Pengelola</label>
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
                <label htmlFor="owner-pass">Kata Sandi Simulasi</label>
                <button
                  type="button"
                  onClick={() => setShowOwnerPass((v) => !v)}
                  aria-label="Tampilkan sandi"
                  className="field-icon pointer-events-auto cursor-pointer border-0 bg-transparent p-0"
                >
                  {showOwnerPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              <button type="submit" data-testid="btn-login-owner-submit" className="btn-submit-craft anim">
                Buka Dashboard Owner
              </button>
            </form>

            <p className="anim mt-5 text-center text-[13.5px] text-[#526861]">
              Akses tim masak?{' '}
              <button
                type="button"
                className="switch-btn-craft"
                onClick={() => setIsKitchenMode(true)}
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
                <label htmlFor="kitchen-user">Petugas Dapur</label>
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
                <label htmlFor="kitchen-pin">Kode Akses Dapur</label>
                <KeyRound className="field-icon h-4 w-4" />
              </div>

              <button type="submit" className="btn-submit-craft anim">
                Masuk Layar Dapur
              </button>
            </form>

            <p className="anim mt-5 text-center text-[13.5px] text-[#526861]">
              Kembali ke pengelola?{' '}
              <button
                type="button"
                className="switch-btn-craft"
                onClick={() => setIsKitchenMode(false)}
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
