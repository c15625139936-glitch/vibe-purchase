// write-schema.ts · 从 model 动态拿到 createSchema / updateSchema
// 也把 zod schema 的 default 值统一补到数据里（后端兼容）
import type { z } from "zod";
import { createSchema as _createSchema, updateSchema as _updateSchema } from "@vibe-purchase/model-core";
import type { IResolvedModel } from "@vibe-purchase/model-core";
import { zodErrorToAppError, type IAppError } from "./errors.js";

export function getCreateSchema(model: IResolvedModel): z.ZodObject<Record<string, z.ZodTypeAny>> {
  return _createSchema(model);
}

export function getUpdateSchema(model: IResolvedModel): z.ZodObject<Record<string, z.ZodTypeAny>> {
  return _updateSchema(model);
}

/**
 * 用 schema 校验 + 补 default 值；失败返回 AppError
 */
export function validateCreate(model: IResolvedModel, data: unknown): { ok: true; data: Record<string, unknown> } | { ok: false; error: IAppError } {
  const schema = getCreateSchema(model);
  const r = schema.safeParse(data);
  if (!r.success) return { ok: false, error: zodErrorToAppError(r.error) };
  return { ok: true, data: r.data as Record<string, unknown> };
}

export function validateUpdate(model: IResolvedModel, data: unknown): { ok: true; data: Record<string, unknown> } | { ok: false; error: IAppError } {
  const schema = getUpdateSchema(model);
  const r = schema.safeParse(data);
  if (!r.success) return { ok: false, error: zodErrorToAppError(r.error) };
  return { ok: true, data: r.data as Record<string, unknown> };
}
