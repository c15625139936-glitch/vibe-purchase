// src/auth.ts · 内存用户存储 + Bearer Token + Idempotency-Key（最小实现，生产接 repo/DB）
import type { IAuthUser, IAuthSession } from "@vibe-purchase/contracts";

// ─── Token：username.randomUUID.timestamp（生产用 HMAC/JWT） ───
const TOKEN_TTL_MS = 60 * 60 * 1000; // 1 小时
function newToken(username: string) {
  const expiresAt = Date.now() + TOKEN_TTL_MS;
  return `${username}.${crypto.randomUUID()}.${expiresAt}`;
}

export interface IStoredUser extends IAuthUser {
  passwordHash: string; // 明文存储（mock only）
}

// 内存单例（mock BFF 用）
export class InMemoryAuthStore {
  private users = new Map<string, IStoredUser>();
  private tokens = new Map<string, { userId: string; expiresAt: number }>();
  private requestCache = new Map<string, { status: number; body: unknown; headers: Record<string, string> }>();
  private readonly MAX_CACHE_SIZE = 1024;

  // ─── register ───
  register(input: { username: string; password: string; displayName?: string; email?: string; }): { ok: true; user: IAuthUser } | { ok: false; message: string; } {
    if (this.users.has(input.username)) return { ok: false, message: "用户名已存在" };
    const user: IStoredUser = {
      id: crypto.randomUUID(),
      username: input.username,
      email: input.email,
      displayName: input.displayName,
      roles: ["user"],
      passwordHash: input.password,
    };
    this.users.set(input.username, user);
    return { ok: true, user: this.toPublic(user) };
  }

  // ─── login ───
  login(username: string, password: string): IAuthSession | null {
    const u = this.users.get(username);
    if (!u || u.passwordHash !== password) return null;
    const accessToken = newToken(username);
    this.tokens.set(accessToken, { userId: u.id, expiresAt: Date.now() + TOKEN_TTL_MS });
    return {
      accessToken,
      refreshToken: newToken(username + "_refresh"),
      expiresIn: TOKEN_TTL_MS / 1000,
      user: this.toPublic(u),
    };
  }

  // ─── bearer resolve ───
  resolveBearer(authorization: string | undefined): IAuthUser | null {
    if (!authorization?.startsWith("Bearer ")) return null;
    const token = authorization.slice(7).trim();
    const rec = this.tokens.get(token);
    if (!rec || rec.expiresAt < Date.now()) return null;
    for (const u of this.users.values()) if (u.id === rec.userId) return this.toPublic(u);
    return null;
  }

  private toPublic(u: IStoredUser): IAuthUser {
    return { id: u.id, username: u.username, email: u.email, displayName: u.displayName, roles: u.roles };
  }

  // ─── Idempotency-Key ───
  checkIdempotency(key: string): { hit: true; cached: { status: number; body: unknown; headers: Record<string, string> } } | { hit: false } {
    const cached = this.requestCache.get(key);
    if (cached) return { hit: true, cached };
    return { hit: false };
  }

  recordIdempotency(key: string, cached: { status: number; body: unknown; headers: Record<string, string> }): void {
    if (this.requestCache.size >= this.MAX_CACHE_SIZE) {
      const first = this.requestCache.keys().next().value as string;
      this.requestCache.delete(first);
    }
    this.requestCache.set(key, cached);
  }

  clear(): void {
    this.users.clear();
    this.tokens.clear();
    this.requestCache.clear();
  }
}

// 单例（BFF 层统一用同一个）
export const authStore = new InMemoryAuthStore();
