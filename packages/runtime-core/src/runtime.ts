// runtime.ts · createRuntime 主函数
import { createLogger } from "@vibe-purchase/log";
import type {
  IRuntimeDefinition,
  IRuntime,
  IRuntimeCtx,
  IHealthItem,
  IDisposable,
} from "./types.js";
import { CycleError, DisposedError } from "./errors.js";

export interface ICreateRuntimeOptions {
  logger?: ReturnType<typeof createLogger>;
  env?: Record<string, unknown>;
}

export function createRuntime(
  definition: IRuntimeDefinition,
  options: ICreateRuntimeOptions = {},
): IRuntime {
  const logger = options.logger ?? createLogger();
  const env = options.env ?? {};

  // 缓存：key → 已创建的 provider 返回值
  const cache = new Map<string, unknown>();
  // 创建顺序：用于 dispose 逆序
  const createdOrder: string[] = [];
  // 循环检测：当前解析栈
  const resolving = new Set<string>();
  // 已 dispose 标志
  let disposed = false;

  const ctx: IRuntimeCtx = {
    capability,
    logger,
    env,
  };

  async function capability<T>(key: string): Promise<T> {
    if (disposed) throw new DisposedError();
    if (!definition[key]) throw new Error(`Runtime 未注册 provider: ${key}`);

    // 命中缓存
    if (cache.has(key)) return cache.get(key) as T;

    // 循环检测
    if (resolving.has(key)) {
      // 构造 cycle 路径：resolving 里从 key 开始的那一段
      const cycle = [...resolving, key];
      const startIdx = cycle.indexOf(key);
      throw new CycleError(cycle.slice(startIdx));
    }

    resolving.add(key);
    try {
      const value = await definition[key]!(ctx);
      cache.set(key, value);
      createdOrder.push(key);
      return value as T;
    } finally {
      resolving.delete(key);
    }
  }

  async function health(): Promise<IHealthItem[]> {
    const items: IHealthItem[] = [];
    for (const key of Object.keys(definition)) {
      // 跳过未创建的（不强制创建，只报告已创建的状态）
      if (!cache.has(key)) {
        items.push({ key, status: "pending", latencyMs: 0 });
        continue;
      }
      const start = performance.now();
      try {
        const value = cache.get(key);
        // 有 health 方法就调；否则当作 ok
        if (value && typeof (value as { health?: () => Promise<void> }).health === "function") {
          await (value as { health: () => Promise<void> }).health();
        }
        items.push({ key, status: "ok", latencyMs: Math.round(performance.now() - start) });
      } catch (e) {
        items.push({
          key,
          status: "error",
          latencyMs: Math.round(performance.now() - start),
          error: e instanceof Error ? e.message : String(e),
        });
      }
    }
    return items;
  }

  async function dispose(): Promise<void> {
    if (disposed) return;
    disposed = true;
    // 逆序销毁
    for (let i = createdOrder.length - 1; i >= 0; i--) {
      const key = createdOrder[i]!;
      const value = cache.get(key);
      if (value && typeof (value as IDisposable).dispose === "function") {
        try {
          await (value as IDisposable).dispose();
        } catch (e) {
          logger.error("runtime dispose 失败", { key, error: e });
        }
      }
    }
    cache.clear();
    createdOrder.length = 0;
  }

  return { capability, health, dispose };
}
