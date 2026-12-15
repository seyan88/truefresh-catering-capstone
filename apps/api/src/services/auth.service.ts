import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { UserRole } from '@truefresh/shared';
import { AppError } from '../middleware/errorHandler.js';
import { hashPassword, type TokenManager, verifyPassword } from '../security/tokenManager.js';

export interface StaffUserDTO {
  id: string;
  username: string;
  fullname: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
}

interface RawUserRow {
  id: string;
  username: string;
  fullname: string;
  password_hash: string;
  role: UserRole;
  is_active: number;
  created_at: string;
}

/**
 * Repository Layer OOP untuk tabel users dan authentications (standar Dicoding Back-End).
 */
export class AuthRepository {
  constructor(private readonly db: DatabaseSync) {}

  findUserByUsername(username: string): RawUserRow | null {
    const row = this.db
      .prepare('SELECT id, username, fullname, password_hash, role, is_active, created_at FROM users WHERE lower(username) = lower(?) LIMIT 1')
      .get(username.trim()) as RawUserRow | undefined;
    return row ?? null;
  }

  findUserById(userId: string): RawUserRow | null {
    const row = this.db
      .prepare('SELECT id, username, fullname, password_hash, role, is_active, created_at FROM users WHERE id = ? LIMIT 1')
      .get(userId) as RawUserRow | undefined;
    return row ?? null;
  }

  listUsers(): StaffUserDTO[] {
    const rows = this.db
      .prepare('SELECT id, username, fullname, role, is_active, created_at FROM users ORDER BY role ASC, created_at ASC')
      .all() as Array<Omit<RawUserRow, 'password_hash'>>;
    return rows.map((r) => ({
      id: String(r.id),
      username: String(r.username),
      fullname: String(r.fullname),
      role: r.role,
      isActive: Number(r.is_active) === 1,
      createdAt: String(r.created_at),
    }));
  }

  countActiveOwners(): number {
    const row = this.db
      .prepare("SELECT COUNT(*) AS cnt FROM users WHERE role = 'OWNER' AND is_active = 1")
      .get() as { cnt: number };
    return Number(row.cnt);
  }

  insertUser(input: { username: string; fullname: string; passwordHash: string; role: UserRole }): StaffUserDTO {
    const id = `usr-${randomUUID().slice(0, 8)}`;
    this.db
      .prepare('INSERT INTO users (id, username, fullname, password_hash, role, is_active) VALUES (?, ?, ?, ?, ?, 1)')
      .run(id, input.username.trim().toLowerCase(), input.fullname.trim(), input.passwordHash, input.role);
    const created = this.findUserById(id)!;
    return {
      id: created.id,
      username: created.username,
      fullname: created.fullname,
      role: created.role,
      isActive: created.is_active === 1,
      createdAt: created.created_at,
    };
  }

  setUserActiveAtomic(userId: string, isActive: boolean): StaffUserDTO | null {
    const existing = this.findUserById(userId);
    if (!existing) return null;

    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db
        .prepare("UPDATE users SET is_active = ?, updated_at = datetime('now') WHERE id = ?")
        .run(isActive ? 1 : 0, userId);
      if (!isActive) {
        this.db.prepare('DELETE FROM authentications WHERE user_id = ?').run(userId);
      }
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }

    const updated = this.findUserById(userId)!;
    return {
      id: updated.id,
      username: updated.username,
      fullname: updated.fullname,
      role: updated.role,
      isActive: updated.is_active === 1,
      createdAt: updated.created_at,
    };
  }

  deleteUserById(userId: string): boolean {
    const res = this.db.prepare('DELETE FROM users WHERE id = ?').run(userId);
    return res.changes > 0;
  }

  addRefreshToken(token: string, userId: string): void {
    this.db.prepare('INSERT OR REPLACE INTO authentications (token, user_id) VALUES (?, ?)').run(token, userId);
  }

  hasRefreshToken(token: string): boolean {
    const row = this.db.prepare('SELECT token FROM authentications WHERE token = ? LIMIT 1').get(token) as
      | { token: string }
      | undefined;
    return Boolean(row);
  }

  deleteRefreshToken(token: string): boolean {
    const res = this.db.prepare('DELETE FROM authentications WHERE token = ?').run(token);
    return res.changes > 0;
  }
}

/**
 * Service Layer OOP untuk Autentikasi Dual-Token JWT & Manajemen Akun Staf (Arahan Advisor Felicia).
 */
export class AuthService {
  constructor(
    private readonly repo: AuthRepository,
    private readonly tokenManager: TokenManager,
  ) {}

  login(username: string, password: string): { accessToken: string; refreshToken: string; user: StaffUserDTO } {
    const user = this.repo.findUserByUsername(username);
    if (!user || !verifyPassword(password, user.password_hash)) {
      throw new AppError(401, 'ERR_AUTH_001', 'Kredensial username atau password tidak valid.');
    }
    if (Number(user.is_active) !== 1) {
      throw new AppError(401, 'ERR_AUTH_REVOKED', 'Akun ini telah dinonaktifkan oleh Owner UMKM.');
    }

    const payload = { userId: user.id, username: user.username, role: user.role };
    const accessToken = this.tokenManager.generateAccessToken(payload);
    const refreshToken = this.tokenManager.generateRefreshToken(payload);
    this.repo.addRefreshToken(refreshToken, user.id);

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        username: user.username,
        fullname: user.fullname,
        role: user.role,
        isActive: true,
        createdAt: user.created_at,
      },
    };
  }

  refreshAccessToken(refreshToken: string): { accessToken: string } {
    const claims = this.tokenManager.verifyRefreshToken(refreshToken);
    if (!this.repo.hasRefreshToken(refreshToken)) {
      throw new AppError(401, 'ERR_AUTH_002', 'Refresh token tidak terdaftar atau sudah di-logout.');
    }
    const user = this.repo.findUserById(claims.userId);
    if (!user || Number(user.is_active) !== 1) {
      this.repo.deleteRefreshToken(refreshToken);
      throw new AppError(401, 'ERR_AUTH_REVOKED', 'Akun telah dinonaktifkan atau dihapus oleh Owner.');
    }
    const accessToken = this.tokenManager.generateAccessToken({
      userId: user.id,
      username: user.username,
      role: user.role,
    });
    return { accessToken };
  }

  logout(refreshToken: string): void {
    const removed = this.repo.deleteRefreshToken(refreshToken);
    if (!removed) {
      throw new AppError(400, 'ERR_AUTH_002', 'Refresh token tidak ditemukan di server.');
    }
  }

  listStaff(): StaffUserDTO[] {
    return this.repo.listUsers();
  }

  createStaff(input: { username: string; fullname: string; password: string; role: UserRole }): StaffUserDTO {
    const existing = this.repo.findUserByUsername(input.username);
    if (existing) {
      throw new AppError(409, 'ERR_VAL_001', `Username '${input.username}' sudah terdaftar.`);
    }
    return this.repo.insertUser({
      username: input.username,
      fullname: input.fullname,
      passwordHash: hashPassword(input.password),
      role: input.role,
    });
  }

  setStaffStatus(targetUserId: string, isActive: boolean, actorUserId?: string): StaffUserDTO {
    const target = this.repo.findUserById(targetUserId);
    if (!target) {
      throw new AppError(404, 'ERR_VAL_001', 'Akun staf tidak ditemukan.');
    }
    if (!isActive) {
      if (actorUserId && target.id === actorUserId) {
        throw new AppError(400, 'ERR_VAL_001', 'Owner tidak dapat menonaktifkan akunnya sendiri.');
      }
      if (target.role === 'OWNER' && Number(target.is_active) === 1 && this.repo.countActiveOwners() <= 1) {
        throw new AppError(400, 'ERR_VAL_001', 'Minimal satu akun OWNER aktif harus tetap tersedia.');
      }
    }
    const updated = this.repo.setUserActiveAtomic(targetUserId, isActive);
    if (!updated) {
      throw new AppError(404, 'ERR_VAL_001', 'Akun staf tidak ditemukan.');
    }
    return updated;
  }

  deleteStaff(targetUserId: string, actorUserId?: string): { deletedId: string } {
    const target = this.repo.findUserById(targetUserId);
    if (!target) {
      throw new AppError(404, 'ERR_VAL_001', 'Akun staf tidak ditemukan.');
    }
    if (actorUserId && target.id === actorUserId) {
      throw new AppError(400, 'ERR_VAL_001', 'Owner tidak dapat menghapus akunnya sendiri.');
    }
    if (target.role === 'OWNER' && Number(target.is_active) === 1 && this.repo.countActiveOwners() <= 1) {
      throw new AppError(400, 'ERR_VAL_001', 'Minimal satu akun OWNER aktif harus tetap tersedia.');
    }
    this.repo.deleteUserById(targetUserId);
    return { deletedId: targetUserId };
  }
}
