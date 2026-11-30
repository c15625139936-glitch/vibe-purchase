// auth-hooks.ts · 顶层 auth hooks
import type { IHttpClient } from "@vibe-purchase/request";
import { useMutation } from "@vibe-purchase/request-react";
import type { IAppError } from "./errors.js";

export function useIndependentLogin(http: IHttpClient) {
  const { mutate, pending, error } = useMutation<
    { username: string; password: string },
    { token: string; user: unknown }
  >({
    mutationFn: (payload) => http.post("/auth/login", payload),
  });
  return {
    login: (username: string, password: string) =>
      mutate({ username, password }) as Promise<{ token: string; user: unknown }>,
    loading: pending,
    error: error as IAppError | null,
  };
}

export function useIndependentRegister(http: IHttpClient) {
  const { mutate, pending, error } = useMutation<
    { username: string; password: string; email?: string },
    { token: string; user: unknown }
  >({
    mutationFn: (payload) => http.post("/auth/register", payload),
  });
  return {
    register: (username: string, password: string, email?: string) =>
      mutate({ username, password, email }) as Promise<{ token: string; user: unknown }>,
    loading: pending,
    error: error as IAppError | null,
  };
}
