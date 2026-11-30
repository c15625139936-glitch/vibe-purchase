// write-schema.ts · 写库 schema 生成（create / update）
import { z } from "zod";
import type { IResolvedModel } from "./types.js";
import { camelToSnake } from "./infer-sql.js";

// 判定字段是否为"服务端自动生成"（create 时应去掉）
function isServerField(logicalName: string, col: { name: string }): boolean {
  const serverFields = new Set(["createdAt", "updatedAt", "deletedAt"]);
  if (serverFields.has(logicalName)) return true;
  const snake = col.name;
  const snakeServer = new Set(["created_at", "updated_at", "deleted_at"]);
  if (snakeServer.has(snake)) return true;
  return false;
}

/**
 * 创建 schema：
 *  - 去掉主键列
 *  - 去掉服务端自动字段（createdAt / updatedAt / deletedAt）
 *  - 有 default 的字段自动变成可选（允许不传）
 */
export function createSchema(model: IResolvedModel): z.ZodObject<Record<string, z.ZodTypeAny>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const [logical, col] of model.columnsByLogical) {
    if (col.virtual) continue;
    if (col.name === model.primaryKey) continue;
    if (isServerField(logical, col)) continue;

    let s = model.fieldMap.get(logical)!;
    // 如果字段有 default → 可选（用户可以不传，后端会填）
    if (col.default !== undefined) {
      // 确保 nullable 先剥掉，再 optional
      // 用 safeParse 测试一下原 schema 是否已经允许 undefined
      // 简单做法：z.union([s, z.undefined()]) 或用 s.optional() 但要考虑 s 可能已经是 optional
      if (!(s instanceof z.ZodOptional)) {
        s = s.optional();
      }
    }
    shape[logical] = s;
  }
  return z.object(shape);
}

/**
 * 更新 schema：
 *  - 主键必填（用于定位）
 *  - 其余字段全部可选
 *  - virtual 字段去掉
 */
export function updateSchema(model: IResolvedModel): z.ZodObject<Record<string, z.ZodTypeAny>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const [logical, col] of model.columnsByLogical) {
    if (col.virtual) continue;
    let s = model.fieldMap.get(logical)!;
    if (col.name === model.primaryKey) {
      // 主键：必填（已经是，保持原样）
      shape[logical] = s;
    } else {
      // 其他全可选
      if (!(s instanceof z.ZodOptional)) {
        s = s.optional();
      }
      shape[logical] = s;
    }
  }
  return z.object(shape);
}

/** 读 schema：完整 zod 对象（去掉 virtual） */
export function readSchema(model: IResolvedModel): z.ZodObject<Record<string, z.ZodTypeAny>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const [logical, col] of model.columnsByLogical) {
    if (col.virtual) continue;
    shape[logical] = model.fieldMap.get(logical)!;
  }
  return z.object(shape);
}

// 重新导出 snake 转换方便外部
export { camelToSnake };
