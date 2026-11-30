import { describe, it, expect } from "vitest";
import { createLogger, MemorySink } from "./index.js";

describe("createLogger · 基础", () => {
  it("默认级别 info，debug 被过滤", () => {
    const sink = new MemorySink();
    const log = createLogger({ sink: sink.sink });
    log.debug("x");
    log.info("y");
    log.warn("z");
    expect(sink.entries.map((e) => e.level)).toEqual(["info", "warn"]);
  });

  it("base 自动写入 entry", () => {
    const sink = new MemorySink();
    const log = createLogger({ base: "app", sink: sink.sink });
    log.info("hi");
    expect(sink.entries[0]!.base).toBe("app");
  });

  it("child 派生 logger，base 拼接", () => {
    const sink = new MemorySink();
    const parent = createLogger({ base: "app", sink: sink.sink });
    const child = parent.child("db");
    child.info("connected");
    expect(sink.entries[0]!.base).toBe("app.db");
  });

  it("child 继续 child，base 链式拼接", () => {
    const sink = new MemorySink();
    const log = createLogger({ base: "a", sink: sink.sink });
    const l1 = log.child("b");
    const l2 = l1.child("c");
    l2.info("deep");
    expect(sink.entries[0]!.base).toBe("a.b.c");
  });

  it("error 级别强制通过", () => {
    const sink = new MemorySink();
    const log = createLogger({ minLevel: "error", sink: sink.sink });
    log.warn("x");
    log.info("x");
    log.debug("x");
    log.error("boom");
    expect(sink.entries).toHaveLength(1);
    expect(sink.entries[0]!.level).toBe("error");
  });
});

describe("createLogger · 脱敏", () => {
  it("默认脱敏 password / token / authorization / secret", () => {
    const sink = new MemorySink();
    const log = createLogger({ sink: sink.sink });
    log.info("auth", { password: "p1", token: "t1", ok: "v" });
    const data = sink.entries[0]!.data as Record<string, unknown>;
    expect(data.password).toBe("***");
    expect(data.token).toBe("***");
    expect(data.ok).toBe("v");
  });

  it("脱敏递归处理嵌套对象", () => {
    const sink = new MemorySink();
    const log = createLogger({ sink: sink.sink });
    log.info("nested", { a: { innerToken: "secret" } });
    const a = (sink.entries[0]!.data as Record<string, { innerToken: string }>).a!;
    expect(a.innerToken).toBe("***");
  });

  it("自定义脱敏键", () => {
    const sink = new MemorySink();
    const log = createLogger({ sink: sink.sink, maskKeys: ["apiKey"] });
    log.info("custom", { apiKey: "k", password: "p" });
    const data = sink.entries[0]!.data as Record<string, unknown>;
    expect(data.apiKey).toBe("***");
    expect(data.password).toBe("p");
  });

  it("data 为 undefined 不写入 entry", () => {
    const sink = new MemorySink();
    const log = createLogger({ sink: sink.sink });
    log.info("plain");
    expect(Object.hasOwn(sink.entries[0]!, "data")).toBe(true);
    expect(sink.entries[0]!.data).toBeUndefined();
  });
});

describe("MemorySink", () => {
  it("clear() 清空", () => {
    const sink = new MemorySink();
    const log = createLogger({ sink: sink.sink });
    log.info("a");
    expect(sink.entries).toHaveLength(1);
    sink.clear();
    expect(sink.entries).toHaveLength(0);
  });
});
