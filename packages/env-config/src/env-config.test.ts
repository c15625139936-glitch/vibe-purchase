import { describe, it, expect } from "vitest";
import { z } from "zod";
import {
  defineEnv,
  nodeEnvSource,
  viteEnvSource,
  publicEnv,
  optionalStr,
  requiredStr,
  optionalInt,
  optionalBool,
} from "./index.js";

describe("defineEnv", () => {
  it("schema 校验通过，正常返回", () => {
    const schema = z.object({
      NODE_ENV: z.string(),
      PORT: z.string(),
    });
    const env = defineEnv(schema, [() => ({ NODE_ENV: "test", PORT: "8080" })]);
    expect(env.NODE_ENV).toBe("test");
    expect(env.PORT).toBe("8080");
  });

  it("schema 校验失败 → 抛 ZodError", () => {
    const schema = z.object({
      PORT: z.string().regex(/^\d+$/, "must be number"),
    });
    expect(() =>
      defineEnv(schema, [() => ({ PORT: "abc" })]),
    ).toThrow();
  });

  it("缺失字段，schema 用 default() 生效", () => {
    const schema = z.object({
      PORT: z.string().default("3000"),
      NODE_ENV: z.string().default("development"),
    });
    const env = defineEnv(schema, [() => ({})]);
    expect(env.PORT).toBe("3000");
    expect(env.NODE_ENV).toBe("development");
  });

  it("多 source 合并，后面覆盖前面", () => {
    const schema = z.object({
      KEY: z.string(),
      A: z.string().default(""),
      B: z.string().default(""),
    });
    const env = defineEnv(schema, [
      () => ({ KEY: "fromA", A: "a" }),
      () => ({ KEY: "fromB", B: "b" }),
    ]);
    expect(env.KEY).toBe("fromB");
    expect(env.A).toBe("a");
    expect(env.B).toBe("b");
  });

  it("Object.freeze：修改抛 TypeError", () => {
    const schema = z.object({ X: z.string() });
    const env = defineEnv(schema, [() => ({ X: "val" })]);
    expect(() => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (env as any).X = "mutated";
    }).toThrow(TypeError);
  });
});

describe("publicEnv", () => {
  it("只保留 VITE_ 前缀字段，去掉前缀", () => {
    const env = defineEnv(
      z.object({
        VITE_APP_NAME: z.string(),
        VITE_API_URL: z.string(),
        NODE_ENV: z.string(),
        DATABASE_URL: z.string(),
      }),
      [() => ({
        VITE_APP_NAME: "test",
        VITE_API_URL: "http://x",
        NODE_ENV: "prod",
        DATABASE_URL: "postgres://y",
      })],
    );
    const pub = publicEnv(env);
    expect(pub).toEqual({ APP_NAME: "test", API_URL: "http://x" });
  });

  it("无 VITE_ 字段返回空对象", () => {
    const env = defineEnv(
      z.object({ NODE_ENV: z.string() }),
      [() => ({ NODE_ENV: "dev" })],
    );
    expect(publicEnv(env)).toEqual({});
  });
});

describe("便捷 helper", () => {
  it("optionalInt 解析 + 默认值", () => {
    const schema = z.object({ PORT: optionalInt("PORT", 3000) });
    expect(defineEnv(schema, [() => ({ PORT: "8080" })]).PORT).toBe(8080);
    expect(defineEnv(schema, [() => ({})]).PORT).toBe(3000);
  });

  it("optionalBool 解析", () => {
    const schema = z.object({ DEBUG: optionalBool("DEBUG", false) });
    expect(defineEnv(schema, [() => ({ DEBUG: "true" })]).DEBUG).toBe(true);
    expect(defineEnv(schema, [() => ({ DEBUG: "0" })]).DEBUG).toBe(false);
    expect(defineEnv(schema, [() => ({})]).DEBUG).toBe(false);
  });
});

describe("source 函数", () => {
  it("viteEnvSource 只是包装 getter", () => {
    const s = viteEnvSource(() => ({ VITE_X: "yes" }));
    expect(s()).toEqual({ VITE_X: "yes" });
  });

  it("nodeEnvSource 返回 process.env 快照", () => {
    // 只验证返回的是对象，内容就是当前进程 env（含 PATH 等）
    const snap = nodeEnvSource()();
    expect(typeof snap).toBe("object");
    expect(Object.keys(snap).length).toBeGreaterThan(0);
  });
});
