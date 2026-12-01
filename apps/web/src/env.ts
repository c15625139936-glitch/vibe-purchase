// src/env.ts · vite 环境读取 + defineEnv
import { defineEnv, viteEnvSource } from "@vibe-purchase/env-config";
// vite 环境 source 通过 getter 延迟读取 import.meta.env
const viteGetter = (): Record<string, string | undefined> => {
  const v = import.meta.env as unknown as Record<string, string | undefined>;
  return {
    VITE_APP_ENV: v.VITE_APP_ENV ?? import.meta.env.MODE,
    VITE_API_MODE: v.VITE_API_MODE,
    VITE_API_BASE_URL: v.VITE_API_BASE_URL,
  };
};
const WEB_SCHEMA = {
  VITE_APP_ENV: { default: "dev" },
  VITE_API_MODE: { default: "mock" },
  VITE_API_BASE_URL: { optional: true },
};
// 这里定义 env 对象，允许直接读取
const raw = defineEnv(
  // @ts-expect-error schema 类型在运行时处理
  WEB_SCHEMA,
  [viteEnvSource(viteGetter)],
) as any;
export const env = raw;
export const APP_MODE: "mock" | "server" = (raw.VITE_API_MODE ?? "mock") as any;
export const API_BASE_URL: string | undefined = raw.VITE_API_BASE_URL;
