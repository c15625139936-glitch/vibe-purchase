// src/env.ts · 服务运行时 env（零逻辑，延迟读取）
import { z } from "zod";
import { defineEnv, nodeEnvSource, optionalInt } from "@vibe-purchase/env-config";

const SERVER_SCHEMA = z.object({
  NODE_ENV: z.enum(["dev", "prod", "test"]).default("dev"),
  PORT: optionalInt("PORT", 3000),
});

export const env = defineEnv(SERVER_SCHEMA, [nodeEnvSource()]);
