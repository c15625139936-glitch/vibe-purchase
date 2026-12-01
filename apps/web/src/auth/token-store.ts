// src/auth/token-store.ts · localStorage 抽象（localStorage 抛错时内存兜底）
import type { ITokenStore } from "@vibe-purchase/hooks-business";

const STORAGE_KEY = "vibe-purchase.auth.token";

/** 内存兜底（SSR / 被禁用的浏览器环境） */
let memoryFallback: string | null = null;

function hasLocalStorage(): boolean {
  try {
    return typeof localStorage !== "undefined";
  } catch {
    return false;
  }
}

function getLS(): Storage | null {
  if (!hasLocalStorage()) return null;
  try {
    // 某些浏览器（隐私模式）localStorage.getItem 会抛
    const _ = localStorage.getItem;
    return localStorage;
  } catch {
    return null;
  }
}

/** 默认 tokenStore：localStorage 为主，失败 → 内存 */
export const tokenStore: ITokenStore = {
  get(): string | null {
    const ls = getLS();
    if (ls) {
      try {
        const v = ls.getItem(STORAGE_KEY);
        if (v !== null) return v;
      } catch {
        /* 忽略 */
      }
    }
    return memoryFallback;
  },
  set(token: string | null): void {
    const ls = getLS();
    if (token === null) {
      if (ls) { try { ls.removeItem(STORAGE_KEY); } catch { /* */ } }
      memoryFallback = null;
      return;
    }
    memoryFallback = token;
    if (ls) {
      try { ls.setItem(STORAGE_KEY, token); } catch { /* 忽略，已存内存 */ }
    }
  },
};

/** 单元测试用：清空所有后端 */
export function __resetTokenStoreForTest(): void {
  memoryFallback = null;
  const ls = getLS();
  if (ls) { try { ls.removeItem(STORAGE_KEY); } catch { /* */ } }
}
