// errors.ts · 错误类型内联（避免 @vibe-purchase/types 依赖）+ zod → AppError
import type { z } from "zod";

export type TErrorKind = "network" | "validation" | "auth" | "permission" | "notFound" | "conflict" | "server";

export interface IAppError {
  kind: TErrorKind;
  code: string;
  message: string;
  /** 字段级校验错误 { [fieldPath]: string[] } */
  fields?: Record<string, string[]>;
  details?: Record<string, unknown>;
}

/**
 * 把 zod.ZodError.flatten() 的结果填进 AppError.fields
 * zod flatten 结构：{ formErrors: string[], fieldErrors: Record<string, string[] | undefined> }
 */
export function zodErrorToAppError(err: z.ZodError | unknown): IAppError {
  const anyErr = err as { flatten?: () => unknown; message?: string };
  if (anyErr && typeof anyErr.flatten === "function") {
    try {
      const flat = anyErr.flatten() as {
        formErrors: string[];
        fieldErrors: Record<string, string[] | undefined>;
      };
      const fields: Record<string, string[]> = {};
      for (const [k, v] of Object.entries(flat.fieldErrors)) {
        if (v && v.length > 0) fields[k] = v;
      }
      return {
        kind: "validation",
        code: "validation",
        message: flat.formErrors[0] ?? "数据校验失败",
        fields,
      };
    } catch {
      // 不是 ZodError
    }
  }
  return {
    kind: "server",
    code: "server",
    message: err instanceof Error ? err.message : String(err),
  };
}
