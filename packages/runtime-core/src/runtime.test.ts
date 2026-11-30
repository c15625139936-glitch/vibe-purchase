// runtime.test.ts · 惰性/缓存/循环/health/dispose
import { describe, it, expect, vi } from "vitest";
import { createRuntime } from "./index.js";
import { CycleError, DisposedError } from "./errors.js";

describe("createRuntime · 惰性 + 缓存", () => {
  it("provider 惰性：capability 前不执行", async () => {
    let called = 0;
    const rt = createRuntime({
      a: async () => { called++; return "A"; },
    });
    expect(called).toBe(0); // 还没调 capability
    expect(await rt.capability<string>("a")).toBe("A");
    expect(called).toBe(1);
  });

  it("同一 key 多次 capability 只建一次", async () => {
    let called = 0;
    const rt = createRuntime({
      a: async () => { called++; return { v: called }; },
    });
    await rt.capability("a");
    await rt.capability("a");
    await rt.capability("a");
    expect(called).toBe(1);
  });
});

describe("createRuntime · 循环检测", () => {
  it("A→B→A 抛 CycleError + 循环路径", async () => {
    const rt = createRuntime({
      a: async (ctx) => ({ b: await ctx.capability("b") }),
      b: async (ctx) => ({ a: await ctx.capability("a") }),
    });
    await expect(rt.capability("a")).rejects.toThrow(CycleError);
    try {
      await rt.capability("a");
    } catch (e) {
      if (e instanceof CycleError) {
        expect(e.cycle).toContain("a");
        expect(e.cycle).toContain("b");
      }
    }
  });

  it("正常依赖链 A→B→C 不循环", async () => {
    const rt = createRuntime({
      a: async (ctx) => ({ c: await ctx.capability("c") }),
      b: async (ctx) => ({ c: await ctx.capability("c") }),
      c: async () => "C",
    });
    expect(await rt.capability("a")).toEqual({ c: "C" });
    expect(await rt.capability("b")).toEqual({ c: "C" });
    expect(await rt.capability("c")).toBe("C");
  });
});

describe("createRuntime · health", () => {
  it("逐项报告 ok/pending", async () => {
    const rt = createRuntime({
      a: async () => ({ name: "A", health: async () => {} }),
      b: async () => ({ name: "B" }),
    });
    await rt.capability("a"); // a 已创建
    const items = await rt.health();
    const a = items.find((i) => i.key === "a");
    const b = items.find((i) => i.key === "b");
    expect(a?.status).toBe("ok");
    expect(b?.status).toBe("pending"); // 未创建
  });
});

describe("createRuntime · dispose", () => {
  it("逆序销毁 + disposed 后拒取", async () => {
    const order: string[] = [];
    const rt = createRuntime({
      a: async () => ({
        dispose: async () => { order.push("a"); },
      }),
      b: async () => ({
        dispose: async () => { order.push("b"); },
      }),
    });
    await rt.capability("a");
    await rt.capability("b");
    await rt.dispose();
    // b 先销毁（后创建的先销毁）
    expect(order).toEqual(["b", "a"]);
    await expect(rt.capability("a")).rejects.toThrow(DisposedError);
  });

  it("没有 dispose 方法的 provider 被跳过", async () => {
    const disposed: string[] = [];
    const rt = createRuntime({
      a: async () => "plain string",
      b: async () => ({ dispose: async () => disposed.push("b") }),
    });
    await rt.capability("a");
    await rt.capability("b");
    await rt.dispose();
    expect(disposed).toEqual(["b"]);
  });
});
