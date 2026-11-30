// env-config · 零内部依赖，运行时依赖 zod（允许）。
// 约束：库包不直接读 process.env / import.meta.env。
// 所有 env 值通过 source 函数注入，延迟到 defineEnv() 调用时才求值。

import { z } from "zod";

/** env 值快照 —— key 大写字符串，值字符串或 undefined */
export type TEnvSnapshot = Record<string, string | undefined>;

/** source：返回 env 快照的函数。defineEnv 调用时才求值（延迟） */
export type EnvSource = () => TEnvSnapshot;

/** Node 环境 source。函数体延迟读取 process.env。 */
export function nodeEnvSource(): EnvSource {
  // 注意：这里没有在模块初始化时读 process.env，只是返回一个 getter
  return () => ({ ...process.env });
}

/** Vite 环境 source。调用方传入 import.meta.env 的快照。 */
export function viteEnvSource(envGetter: () => TEnvSnapshot): EnvSource {
  return envGetter;
}

/** defineEnv 的返回类型由 schema 的 output 推断 */
export function defineEnv<TSchema extends z.ZodTypeAny>(
  schema: TSchema,
  sources: EnvSource[],
): z.infer<TSchema> {
  // 合并 sources：后面的覆盖前面的（同 key）
  const merged: TEnvSnapshot = {};
  for (const src of sources) {
    const snap = src();
    for (const [k, v] of Object.entries(snap)) {
      merged[k] = v;
    }
  }
  const result = schema.parse(merged);
  return Object.freeze(result);
}

/** 从冻结的 env 中提取前端可见字段（key 以 VITE_ 开头，去掉前缀） */
export function publicEnv<T extends Record<string, unknown>>(env: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(env)) {
    if (k.startsWith("VITE_")) {
      out[k.slice(5)] = v;
    }
  }
  return out;
}

/** 便捷方法：把纯字符串 schema 转成可选字段，未提供时返回 undefined */
export function optionalStr(key: string) {
  return z.string().min(1).optional();
}

/** 便捷方法：必须存在的字符串字段 */
export function requiredStr(key: string) {
  return z.string().min(1, `${key} is required`);
}

/** 便捷方法：整数（从 env 字符串解析） */
export function optionalInt(key: string, fallback?: number) {
  const base = z
    .string()
    .regex(/^-?\d+$/, `${key} must be integer`)
    .transform((v) => parseInt(v, 10));
  return fallback === undefined ? base.optional() : base.default(String(fallback));
}

/** 便捷方法：boolean（从 env 字符串 "true"/"false"/"1"/"0" 解析） */
export function optionalBool(key: string, fallback?: boolean) {
  const base = z
    .enum(["true", "false", "1", "0"])
    .transform((v) => v === "true" || v === "1");
  return fallback === undefined ? base.optional() : base.default(fallback ? "true" : "false");
}
