import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldAlert, ShieldCheck, Trash2, UserCheck, UserPlus, Users, UserX } from 'lucide-react';
import { apiFetch } from '../lib/apiClient';
import { useUiStore } from '../stores/useUiStore';

interface StaffAccount {
  id: string;
  username: string;
  fullname: string;
  role: 'OWNER' | 'KITCHEN';
  isActive: boolean;
}

export function StaffPage() {
  const queryClient = useQueryClient();
  const { showToast, authUser, activeRole } = useUiStore();
  const isOwner = (authUser?.role ?? activeRole) === 'OWNER';

  const [username, setUsername] = useState('');
  const [fullname, setFullname] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'KITCHEN' | 'OWNER'>('KITCHEN');

  const { data: staffList = [], isLoading, error } = useQuery({
    queryKey: ['auth', 'staff'],
    queryFn: () => apiFetch<StaffAccount[]>('/api/v1/auth/staff'),
    enabled: isOwner,
  });

  const createStaffMutation = useMutation({
    mutationFn: () =>
      apiFetch<StaffAccount>('/api/v1/auth/staff', {
        method: 'POST',
        body: JSON.stringify({
          username: username.trim(),
          fullname: fullname.trim(),
          password,
          role,
        }),
      }),
    onSuccess: (created) => {
      showToast(`Akun staf "${created.fullname}" berhasil dibuat`);
      setUsername('');
      setFullname('');
      setPassword('');
      setRole('KITCHEN');
      queryClient.invalidateQueries({ queryKey: ['auth', 'staff'] });
    },
    onError: (err) => {
      showToast((err as Error).message);
    },
  });

  const toggleStatusMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      apiFetch<StaffAccount>(`/api/v1/auth/staff/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive }),
      }),
    onSuccess: (updated) => {
      showToast(
        updated.isActive
          ? `Akun ${updated.username} diaktifkan kembali`
          : `Akun ${updated.username} dinonaktifkan & sesi token dicabut`
      );
      queryClient.invalidateQueries({ queryKey: ['auth', 'staff'] });
    },
    onError: (err) => {
      showToast((err as Error).message);
    },
  });

  const deleteStaffMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ deletedId: string }>(`/api/v1/auth/staff/${id}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      showToast('Akun staf berhasil dihapus permanen');
      queryClient.invalidateQueries({ queryKey: ['auth', 'staff'] });
    },
    onError: (err) => {
      showToast((err as Error).message);
    },
  });

  const handleCreateSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      showToast('Password minimal 8 karakter');
      return;
    }
    createStaffMutation.mutate();
  };

  const handleDeleteStaff = (staff: StaffAccount) => {
    const confirmed = window.confirm(
      `Hapus permanen akun staf "${staff.fullname}" (@${staff.username})? Tindakan ini tidak bisa dibatalkan.`
    );
    if (!confirmed) return;
    deleteStaffMutation.mutate(staff.id);
  };

  const isRowActionPending = toggleStatusMutation.isPending || deleteStaffMutation.isPending;

  if (!isOwner) {
    return (
      <div className="tone-panel border border-rose-500/30 p-8 text-center">
        <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-rose-500" />
        <h1 className="font-serif text-2xl font-bold">Akses Dibatasi Khusus Owner</h1>
        <p className="mt-2 text-sm text-[var(--ink-muted)]">
          Halaman Manajemen Akun Staf hanya dapat dibuka dan dikelola oleh akun dengan peran OWNER.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-widest uppercase text-[var(--accent-pandan)]">
            Kontrol Akses · Khusus Owner
          </p>
          <h1 className="page-headline mt-1 text-3xl">Manajemen Akun Staf & Dapur</h1>
        </div>
        {authUser && (
          <div className="inline-flex items-center gap-2 rounded-full bg-[var(--surface-tint-emerald)] px-3.5 py-1.5 text-xs font-bold text-[var(--accent-pandan)]">
            <ShieldCheck className="h-4 w-4" />
            <span>Login Aktif: {authUser.fullname}</span>
          </div>
        )}
      </div>

      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Form Tambah Staf */}
        <form
          onSubmit={handleCreateSubmit}
          data-testid="staff-create-form"
          className="tone-panel space-y-4 border border-[var(--divider-soft)] p-6 lg:col-span-5"
        >
          <div className="flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-[var(--accent-pandan)]" />
            <h2 className="font-serif text-xl font-bold">Tambah Akun Staf Baru</h2>
          </div>

          <div className="space-y-1">
            <label htmlFor="staff-fullname" className="block text-xs font-bold">
              Nama Lengkap
            </label>
            <input
              id="staff-fullname"
              type="text"
              required
              placeholder="Contoh: Wayan Dapur Pagi"
              value={fullname}
              onChange={(e) => setFullname(e.target.value)}
              className="w-full rounded-xl border border-[var(--divider-soft)] bg-[var(--surface-step-2)] px-3 py-2 text-xs"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="staff-username" className="block text-xs font-bold">
              Username Login
            </label>
            <input
              id="staff-username"
              type="text"
              required
              placeholder="Contoh: chef_wayan"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded-xl border border-[var(--divider-soft)] bg-[var(--surface-step-2)] px-3 py-2 text-xs"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="staff-password" className="block text-xs font-bold">
              Kata Sandi (Minimal 8 Karakter)
            </label>
            <input
              id="staff-password"
              type="password"
              required
              minLength={8}
              placeholder="Minimal 8 karakter"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-[var(--divider-soft)] bg-[var(--surface-step-2)] px-3 py-2 text-xs"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="staff-role" className="block text-xs font-bold">
              Peran Akses
            </label>
            <select
              id="staff-role"
              value={role}
              onChange={(e) => setRole(e.target.value as 'KITCHEN' | 'OWNER')}
              className="w-full rounded-xl border border-[var(--divider-soft)] bg-[var(--surface-step-2)] px-3 py-2 text-xs font-semibold"
            >
              <option value="KITCHEN">KITCHEN (Tim Dapur)</option>
              <option value="OWNER">OWNER (Pengelola Penuh)</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={createStaffMutation.isPending}
            data-testid="btn-staff-submit"
            className="w-full rounded-xl bg-[var(--accent-pandan)] px-4 py-2.5 text-xs font-bold text-[var(--accent-pandan-ink)] transition hover:opacity-90 disabled:opacity-50"
          >
            {createStaffMutation.isPending ? 'Menyimpan...' : 'Simpan Akun Staf'}
          </button>
        </form>

        {/* Daftar Akun Staf */}
        <div
          data-testid="staff-account-list"
          className="tone-panel border border-[var(--divider-soft)] p-6 lg:col-span-7"
        >
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-[var(--accent-spice)]" />
              <h2 className="font-serif text-xl font-bold">Daftar Akun Terdaftar</h2>
            </div>
            <span className="text-xs font-semibold text-[var(--ink-muted)]">
              {staffList.length} akun
            </span>
          </div>

          {isLoading ? (
            <p className="text-xs text-[var(--ink-muted)]">Memuat daftar akun staf...</p>
          ) : error ? (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs">
              {(error as Error).message}
            </div>
          ) : staffList.length === 0 ? (
            <p className="text-xs text-[var(--ink-muted)]">Belum ada data akun staf.</p>
          ) : (
            <div className="space-y-3">
              {staffList.map((staff) => {
                const isSelf = authUser?.id === staff.id;
                return (
                  <div
                    key={staff.id}
                    className="tone-band flex flex-wrap items-center justify-between gap-3 p-4 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold">{staff.fullname}</span>
                        <span className="rounded-md bg-[var(--surface-step-2)] px-2 py-0.5 font-mono text-[11px]">
                          @{staff.username}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            staff.role === 'OWNER'
                              ? 'bg-[var(--surface-tint-spice)] text-[var(--accent-spice)]'
                              : 'bg-[var(--surface-tint-emerald)] text-[var(--accent-pandan)]'
                          }`}
                        >
                          {staff.role}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            staff.isActive
                              ? 'bg-emerald-500/15 text-emerald-600'
                              : 'bg-rose-500/15 text-rose-500'
                          }`}
                        >
                          {staff.isActive ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </div>
                    </div>

                    {!isSelf && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isRowActionPending}
                          onClick={() =>
                            toggleStatusMutation.mutate({
                              id: staff.id,
                              isActive: !staff.isActive,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--divider-soft)] bg-[var(--surface-step-2)] px-2.5 py-1.5 font-semibold transition hover:bg-[var(--surface-tint-emerald)] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {staff.isActive ? (
                            <>
                              <UserX className="h-3.5 w-3.5 text-amber-500" />
                              <span>Nonaktifkan</span>
                            </>
                          ) : (
                            <>
                              <UserCheck className="h-3.5 w-3.5 text-emerald-500" />
                              <span>Aktifkan</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          disabled={isRowActionPending}
                          aria-label={`Hapus ${staff.username}`}
                          onClick={() => handleDeleteStaff(staff)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 font-semibold text-rose-500 transition hover:bg-rose-500/20 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Hapus</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}