// errors.ts · model-core 自定义错误基类
export class ModelCoreError extends Error {
  public kind: string;
  public details?: unknown;
  constructor(kind: string, message: string, details?: unknown) {
    super(message);
    this.kind = kind;
    this.details = details;
    this.name = "ModelCoreError";
  }
}

/** zod → SQL 类型推断失败 */
export class InferError extends ModelCoreError {
  constructor(message: string, details?: unknown) {
    super("infer", message, details);
    this.name = "InferError";
  }
}

/** defineModel / ModelRegistry 入参校验失败 */
export class ValidationError extends ModelCoreError {
  constructor(message: string, details?: unknown) {
    super("validation", message, details);
    this.name = "ValidationError";
  }
}

/** 注册表拓扑：未知引用 / 循环 */
export class RegistryError extends ModelCoreError {
  constructor(message: string, details?: unknown) {
    super("registry", message, details);
    this.name = "RegistryError";
  }
}
