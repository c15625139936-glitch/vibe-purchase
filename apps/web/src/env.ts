// src/env.ts · vite 环境读取 + defineEnv
import { z } from "zod";
import { defineEnv, viteEnvSource } from "@vibe-purchase/env-config";

const viteGetter = (): Record<string, string | undefined> => {
  const v = import.meta.env as unknown as Record<string, string | undefined>;
  return {
    VITE_APP_ENV: v.VITE_APP_ENV ?? import.meta.env.MODE,
    VITE_API_MODE: v.VITE_API_MODE,
    VITE_API_BASE_URL: v.VITE_API_BASE_URL,
  };
};

const WEB_SCHEMA = z.object({
  VITE_APP_ENV: z.enum(["dev", "prod", "test"]).default("dev"),
  VITE_API_MODE: z.enum(["mock", "server"]).default("mock"),
  VITE_API_BASE_URL: z.string().url().optional(),
});

export const env = defineEnv(
  // @ts-expect-error Zod v4 vs env-config ZodTypeAny 兼容问题（运行时 OK）
  WEB_SCHEMA,
  [viteEnvSource(viteGetter)],
);
export const APP_MODE: "mock" | "server" = env.VITE_API_MODE;
export const API_BASE_URL: string | undefined = env.VITE_API_BASE_URL;
