// log · 零内部依赖。仅依赖 Node 的 console 作为默认 sink。

/** 日志级别（数字越大越严重） */
export type TLogLevel = "debug" | "info" | "warn" | "error";

const LEVEL_NUM: Record<TLogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

/** 日志条目（sink 收到的完整对象） */
export interface ILogEntry {
  level: TLogLevel;
  base: string;
  message: string;
  data?: unknown;
  timestamp: string; // ISO
}

/** sink：接收脱敏后的日志条目 */
export type TSink = (entry: ILogEntry) => void;

/** logger 配置 */
export interface ILoggerOptions {
  base?: string;
  minLevel?: TLogLevel;
  sink?: TSink;
  /** 脱敏键名（小写匹配，可包含关键词）。默认脱敏 password/token/authorization/secret。 */
  maskKeys?: string[];
}

/** MemorySink：把日志收集到数组，方便测试 */
export class MemorySink {
  public entries: ILogEntry[] = [];
  public sink: TSink = (entry) => { this.entries.push(entry); };
  public clear() { this.entries = []; }
}

const DEFAULT_MASK_KEYS = ["password", "token", "authorization", "secret"];

/** 脱敏：key 包含 maskKeys 中任一关键词 → 值替换为 "***"；递归处理嵌套对象 */
function maskValue(data: unknown, maskKeys: string[]): unknown {
  if (data === null || data === undefined) return data;
  if (typeof data !== "object") return data;
  if (Array.isArray(data)) {
    return data.map((v) => maskValue(v, maskKeys));
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(data as Record<string, unknown>)) {
    const lower = k.toLowerCase();
    const shouldMask = maskKeys.some((mk) => lower.includes(mk.toLowerCase()));
    out[k] = shouldMask ? "***" : maskValue(v, maskKeys);
  }
  return out;
}

/** 创建 logger 实例 */
export function createLogger(options: ILoggerOptions = {}) {
  const base = options.base ?? "";
  const minLevel = options.minLevel ?? "info";
  const sink: TSink = options.sink ?? defaultConsoleSink;
  const maskKeys = options.maskKeys ?? DEFAULT_MASK_KEYS;
  const minNum = LEVEL_NUM[minLevel];

  function shouldLog(level: TLogLevel): boolean {
    return LEVEL_NUM[level] >= minNum;
  }

  function emit(level: TLogLevel, message: string, data?: unknown) {
    if (!shouldLog(level)) return;
    const entry: ILogEntry = {
      level,
      base,
      message,
      data: data !== undefined ? maskValue(data, maskKeys) : undefined,
      timestamp: new Date().toISOString(),
    };
    sink(entry);
  }

  return {
    debug: (msg: string, data?: unknown) => emit("debug", msg, data),
    info: (msg: string, data?: unknown) => emit("info", msg, data),
    warn: (msg: string, data?: unknown) => emit("warn", msg, data),
    error: (msg: string, data?: unknown) => emit("error", msg, data),
    base,
    child(childBase: string) {
      const parentBase = base ? `${base}.${childBase}` : childBase;
      return createLogger({ base: parentBase, minLevel, sink, maskKeys });
    },
  };
}

export type ILogger = ReturnType<typeof createLogger>;

function defaultConsoleSink(entry: ILogEntry) {
  const prefix = entry.base ? `[${entry.base}] ` : "";
  const label = entry.level.toUpperCase();
  const args = [entry.data !== undefined ? { message: entry.message, data: entry.data } : entry.message];
  switch (entry.level) {
    case "debug":
      if (console.debug) console.debug(`${label} ${prefix}`, ...args);
      break;
    case "info":
      console.info(`${label} ${prefix}`, ...args);
      break;
    case "warn":
      console.warn(`${label} ${prefix}`, ...args);
      break;
    case "error":
      console.error(`${label} ${prefix}`, ...args);
      break;
  }
}
