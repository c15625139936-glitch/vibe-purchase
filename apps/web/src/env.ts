// src/env.ts · vite 环境读取 + 本地校验
import { z } from "zod";

const WEB_SCHEMA = z.object({
  VITE_APP_ENV: z.enum(["dev", "prod", "test"]).default("dev"),
  VITE_API_MODE: z.enum(["mock", "server"]).default("mock"),
  // 允许两种写法：同源相对路径（"/api"，由 vite proxy / 网关转发）或完整 URL
  VITE_API_BASE_URL: z
    .string()
    .refine((v) => v.startsWith("/") || /^https?:\/\/[^\s]+$/.test(v), {
      message: "必须是 / 开头的相对路径或 http(s) 完整地址",
    })
    .optional(),
});

const rawEnv = import.meta.env as unknown as Record<string, string | undefined>;

const rawAppEnv = rawEnv.VITE_APP_ENV ?? import.meta.env.MODE;
const appEnv: "dev" | "prod" | "test" =
  rawAppEnv === "production"
    ? "prod"
    : rawAppEnv === "test"
      ? "test"
      : "dev";

const rawApiMode = rawEnv.VITE_API_MODE;
const apiMode: "mock" | "server" =
  rawApiMode === "server" || rawApiMode === "off" ? "server" : "mock";

const apiBaseUrl = rawEnv.VITE_API_BASE_URL || undefined;

const parsed = WEB_SCHEMA.safeParse({
  VITE_APP_ENV: appEnv,
  VITE_API_MODE: apiMode,
  VITE_API_BASE_URL: apiBaseUrl,
});

if (!parsed.success) {
  const issues = parsed.error.issues
    .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
    .join("\n- ");

  throw new Error(`Web 环境变量校验失败：\n- ${issues}`);
}

export const env = Object.freeze({
  ...parsed.data,
  APP_ENV: parsed.data.VITE_APP_ENV,
  API_BASE_URL: parsed.data.VITE_API_BASE_URL,
  MOCK_MODE: parsed.data.VITE_API_MODE === "mock" ? "on" : "off",
});

export const APP_MODE: "mock" | "server" = env.VITE_API_MODE;
export const MOCK_MODE: "on" | "off" = env.MOCK_MODE;
export const API_BASE_URL: string | undefined = env.API_BASE_URL;

