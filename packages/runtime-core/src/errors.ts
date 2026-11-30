// errors.ts · runtime-core 专属错误
export class RuntimeError extends Error {
  public kind: string;
  constructor(kind: string, message: string) {
    super(message);
    this.kind = kind;
    this.name = "RuntimeError";
  }
}

export class CycleError extends RuntimeError {
  public cycle: string[];
  constructor(cycle: string[]) {
    super("cycle", `RESOLVE_CYCLE: ${cycle.join(" → ")}`);
    this.cycle = cycle;
    this.name = "CycleError";
  }
}

export class DisposedError extends RuntimeError {
  constructor() {
    super("disposed", "Runtime 已 dispose，不可再 capability");
    this.name = "DisposedError";
  }
}
