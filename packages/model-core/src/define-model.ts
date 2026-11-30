// define-model.ts · 主入口：把 IModelSpec 解析成 IResolvedModel
import type { z } from "zod";
import type { IColumnSpec, IIndexSpec, IModelSpec, IResolvedModel } from "./types.js";
import { inferColumn, camelToSnake } from "./infer-sql.js";
import { ValidationError, InferError } from "./errors.js";

// ─── 命名校验 ───
const SNAKE_RE = /^[a-z][a-z0-9_]*$/;
const CAMEL_RE = /^[a-z][a-zA-Z0-9]*$/;

function assertSnake(name: string, label: string) {
  if (!SNAKE_RE.test(name)) throw new ValidationError(`${label} 必须是 snake_case：${name}`);
}
function assertCamel(name: string, label: string) {
  if (!CAMEL_RE.test(name)) throw new ValidationError(`${label} 必须是 camelCase：${name}`);
}

/**
 * 解析 model spec：
 * 1. 表名 / 主键 snake_case，字段名 camelCase
 * 2. 每个 field 先 infer-sql，再用 field.column 覆盖（列覆盖优先）
 * 3. 部分索引必须显式命名
 */
export function defineModel(spec: IModelSpec): IResolvedModel {
  // 1. 命名校验
  assertSnake(spec.tableName, "tableName");
  assertSnake(spec.primaryKey, "primaryKey");

  if (spec.fields.length === 0) {
    throw new ValidationError("model 至少要有一个字段");
  }

  const columnsByLogical = new Map<string, IColumnSpec>();
  const fieldMap = new Map<string, z.ZodTypeAny>();

  for (const field of spec.fields) {
    assertCamel(field.logicalName, `field.logicalName (${spec.tableName})`);

    // 2. 推断（可能抛 InferError）
    let column: IColumnSpec;
    try {
      column = inferColumn(field.logicalName, field.zodSchema);
    } catch (e) {
      if (e instanceof InferError) {
        throw new InferError(
          `字段 ${spec.tableName}.${field.logicalName} 推断失败：${e.message}`,
          e.details,
        );
      }
      throw e;
    }

    // 3. 列覆盖优先
    if (field.column) {
      column = { ...column, ...field.column };
      // 如果用户覆盖了 name（列名），也要同步 snake 映射
    }

    columnsByLogical.set(field.logicalName, column);
    fieldMap.set(field.logicalName, field.zodSchema);
  }

  // 4. 索引校验
  const indexes: IIndexSpec[] = [];
  if (spec.indexes) {
    for (const idx of spec.indexes) {
      if (idx.partialCondition && !idx.name) {
        throw new ValidationError(`表 ${spec.tableName} 部分索引必须显式命名`);
      }
      indexes.push({ ...idx });
    }
  }

  // 5. snake_case 列名 → logicalName 映射
  const snakeToLogical = new Map<string, string>();
  for (const [logical, col] of columnsByLogical) {
    snakeToLogical.set(col.name, logical);
  }

  // 6. 主键校验：必须存在对应字段
  const primaryKeyLogical = [...columnsByLogical.values()].find(
    (c) => c.name === spec.primaryKey,
  )?.logicalName;
  if (!primaryKeyLogical) {
    throw new ValidationError(
      `主键 ${spec.primaryKey} 在 fields 中找不到对应列`,
    );
  }

  return {
    tableName: spec.tableName,
    primaryKey: spec.primaryKey,
    primaryKeyLogical,
    columnsByLogical,
    snakeToLogical,
    indexes,
    fieldMap,
    description: spec.description,
  };
}

// ─── fromRow：DB snake_case → TS camelCase ───

export interface IFromRowOptions {
  /** 缺失字段填 undefined（默认）还是保留原始值 */
  strict?: boolean;
}

/**
 * DB 行 → TS 对象
 * 双兼容：先按 snake_case 列名查，找不到再按 camelCase logicalName 兜底。
 */
export function fromRow(
  model: IResolvedModel,
  row: Record<string, unknown>,
  options: IFromRowOptions = {},
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [logicalName, col] of model.columnsByLogical) {
    if (col.virtual) continue; // virtual 列不从 DB 填
    // 优先：snake_case 列名
    if (col.name in row) {
      out[logicalName] = row[col.name];
    } else if (logicalName in row) {
      // 兜底：前端可能直接传 camelCase
      out[logicalName] = row[logicalName];
    } else if (!options.strict) {
      out[logicalName] = undefined;
    }
    // strict 模式下：两边都没则跳过
  }
  return out;
}

// ─── toRow：TS camelCase → DB snake_case ───

/** 跳过 virtual 和 undefined；输出 { snake_case → value } */
export function toRow(
  model: IResolvedModel,
  obj: Record<string, unknown>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [logicalName, col] of model.columnsByLogical) {
    if (col.virtual) continue;
    const value = obj[logicalName];
    if (value === undefined) continue;
    out[col.name] = value;
  }
  return out;
}

export { camelToSnake };
