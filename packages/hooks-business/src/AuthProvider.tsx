// AuthProvider.tsx · 认证状态 + tokenStore（localStorage 抽象）
// 状态机：anonymous → checking → authenticated / unavailable
// token 只从 tokenStore 读写，Provider 不感知后端实现
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { IHttpClient } from "@vibe-purchase/request";

// ── tokenStore 抽象（默认 localStorage，可 mock）──
export interface ITokenStore {
  get(): string | null;
  set(token: string | null): void;
}

export const localStorageTokenStore: ITokenStore = {
  get(): string | null {
    try {
      return typeof localStorage !== "undefined" ? localStorage.getItem("vbp.token") : null;
    } catch {
      return null;
    }
  },
  set(token: string | null): void {
    try {
      if (typeof localStorage === "undefined") return;
      if (token) localStorage.setItem("vbp.token", token);
      else localStorage.removeItem("vbp.token");
    } catch {
      /* ignore */
    }
  },
};

// ── 状态 ──
export type TAuthStatus = "anonymous" | "checking" | "authenticated" | "unavailable";

export interface IAuthUser {
  id: string;
  username?: string;
  email?: string;
  roles?: string[];
}

export interface IAuthContext {
  status: TAuthStatus;
  user: IAuthUser | null;
  token: string | null;
  login: (username: string, password: string) => Promise<boolean>;
  register: (username: string, password: string, email?: string) => Promise<boolean>;
  logout: () => void;
  /** 手动校验已存 token（启动时跑一次） */
  check: () => Promise<void>;
}

const AuthCtx = createContext<IAuthContext | null>(null);

export function AuthProvider(props: {
  http: IHttpClient;
  tokenStore?: ITokenStore;
  children: ReactNode;
}) {
  const store = props.tokenStore ?? localStorageTokenStore;
  const [status, setStatus] = useState<TAuthStatus>("anonymous");
  const [user, setUser] = useState<IAuthUser | null>(null);
  const [token, setToken] = useState<string | null>(() => store.get());
  const checkRan = useRef(false);

  const check = useCallback(async () => {
    const t = store.get();
    if (!t) {
      setStatus("anonymous");
      setUser(null);
      setToken(null);
      return;
    }
    setStatus("checking");
    try {
      const me = await props.http.get<IAuthUser>("/auth/me");
      setUser(me);
      setToken(t);
      setStatus("authenticated");
    } catch {
      store.set(null);
      setToken(null);
      setUser(null);
      setStatus("unavailable");
    }
  }, [props.http, store]);

  const login = useCallback(
    async (username: string, password: string): Promise<boolean> => {
      try {
        const res = await props.http.post<{ token: string; user: IAuthUser }>("/auth/login", { username, password });
        store.set(res.token);
        setToken(res.token);
        setUser(res.user);
        setStatus("authenticated");
        return true;
      } catch {
        setStatus("unavailable");
        return false;
      }
    },
    [props.http, store],
  );

  const register = useCallback(
    async (username: string, password: string, email?: string): Promise<boolean> => {
      try {
        const res = await props.http.post<{ token: string; user: IAuthUser }>("/auth/register", { username, password, email });
        store.set(res.token);
        setToken(res.token);
        setUser(res.user);
        setStatus("authenticated");
        return true;
      } catch {
        return false;
      }
    },
    [props.http, store],
  );

  const logout = useCallback(() => {
    store.set(null);
    setToken(null);
    setUser(null);
    setStatus("anonymous");
  }, [store]);

  // 启动时自动 check（只跑一次）
  useEffect(() => {
    if (checkRan.current) return;
    checkRan.current = true;
    check();
  }, [check]);

  const value = useMemo<IAuthContext>(
    () => ({ status, user, token, login, register, logout, check }),
    [status, user, token, login, register, logout, check],
  );

  return <AuthCtx.Provider value={value}>{props.children}</AuthCtx.Provider>;
}

export function useAuth(): IAuthContext {
  const c = useContext(AuthCtx);
  if (!c) throw new Error("useAuth 必须在 AuthProvider 内");
  return c;
}
