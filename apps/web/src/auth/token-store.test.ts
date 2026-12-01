// src/auth/token-store.test.ts
import { describe, it, expect, beforeEach, vi } from "vitest";
import { tokenStore, __resetTokenStoreForTest } from "./token-store.js";

describe("apps/web · token-store", () => {
  beforeEach(() => { __resetTokenStoreForTest(); });

  it("正常 get/set", () => {
    expect(tokenStore.get()).toBeNull();
    tokenStore.set("tk-001");
    expect(tokenStore.get()).toBe("tk-001");
  });

  it("set(null) 清除", () => {
    tokenStore.set("tk-001");
    tokenStore.set(null);
    expect(tokenStore.get()).toBeNull();
  });

  it("localStorage 抛错时内存兜底", () => {
    // 用 delete 或 override：构造一个 localStorage 抛错的 mock
    const orig = globalThis.localStorage;
    Object.defineProperty(globalThis, "localStorage", { value: { getItem: () => { throw new Error("disabled"); }, setItem: () => { throw new Error("disabled"); }, removeItem: () => { throw new Error("disabled"); } }, writable: true, configurable: true });
    __resetTokenStoreForTest();
    expect(() => tokenStore.set("tk-002")).not.toThrow();
    expect(tokenStore.get()).toBe("tk-002");
    tokenStore.set(null);
    expect(tokenStore.get()).toBeNull();
    Object.defineProperty(globalThis, "localStorage", { value: orig, writable: true, configurable: true });
  });
});
