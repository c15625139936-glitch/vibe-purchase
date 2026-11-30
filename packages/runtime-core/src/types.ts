// types.ts · runtime-core 共享接口
import type { ILogger } from "@vibe-purchase/log";

/** provider 返回值如果有 dispose 方法，runtime.dispose 时会调它 */
export interface IDisposable {
  dispose(): Promise<void> | void;
}

/** provider 函数签名 */
export type TProviderFn<T> = (ctx: IRuntimeCtx) => Promise<T> | T;

/** 用户传入的 runtime definition：key → provider */
export interface IRuntimeDefinition {
  [key: string]: TProviderFn<unknown>;
}

/** runtime ctx（注入给 provider） */
export interface IRuntimeCtx {
  capability<T>(key: string): Promise<T>;
  logger: ILogger;
  env: Record<string, unknown>;
}

/** health 单项结果 */
export interface IHealthItem {
  key: string;
  status: "ok" | "error" | "pending";
  latencyMs: number;
  error?: string;
}

/** 对外 runtime 接口 */
export interface IRuntime {
  capability<T>(key: string): Promise<T>;
  health(): Promise<IHealthItem[]>;
  dispose(): Promise<void>;
}
