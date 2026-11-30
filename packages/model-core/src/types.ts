// types.ts · model-core 共享类型定义
import type { z } from "zod";

/** 支持的 Postgres 列类型（model-core 只做推断，不生成 SQL） */
export type TColumnType =
  | "uuid"
  | "varchar"
  | "text"
  | "int"
  | "bigint"
  | "numeric"
  | "boolean"
  | "timestamptz"
  | "date"
  | "jsonb";

/** 已解析的列规格 */
export interface IColumnSpec {
  /** 数据库 snake_case 列名 */
  name: string;
  /** TS camelCase 逻辑名 */
  logicalName: string;
  type: TColumnType;
  nullable: boolean;
  default?: unknown;
  unique?: boolean;
  references?: { table: string; column: string };
  /** 虚拟列：不写入 DB，toRow 时跳过，fromRow 时也尝试填充 */
  virtual?: boolean;
  description?: string;
  /** numeric 专用精度 */
  precision?: number;
  /** numeric 专用小数位 */
  scale?: number;
  /** varchar 专用长度 */
  length?: number;
}

/** 索引规格 */
export interface IIndexSpec {
  /** 索引名（部分索引必须显式给，普通索引可留空由定义者填） */
  name?: string;
  /** snake_case 列名 */
  columns: string[];
  unique?: boolean;
  /** Postgres 部分索引条件 */
  partialCondition?: string;
}

/** 字段定义（用户传入） */
export interface IModelField {
  /** camelCase 逻辑名 */
  logicalName: string;
  zodSchema: z.ZodTypeAny;
  /** 列覆盖 —— 此处的字段会覆盖 infer-sql 的推断结果 */
  column?: Partial<IColumnSpec>;
}

/** 用户输入的 model spec */
export interface IModelSpec {
  tableName: string;
  /** snake_case 主键列（当前只支持单列） */
  primaryKey: string;
  fields: IModelField[];
  indexes?: IIndexSpec[];
  description?: string;
}

/** defineModel 解析后的 model（含完整列、映射表） */
export interface IResolvedModel {
  tableName: string;
  primaryKey: string;
  primaryKeyLogical: string;
  /** 完整列定义，按 logicalName 索引 */
  columnsByLogical: Map<string, IColumnSpec>;
  /** snake_case → logicalName 映射（fromRow 用） */
  snakeToLogical: Map<string, string>;
  indexes: IIndexSpec[];
  fieldMap: Map<string, z.ZodTypeAny>;
  description?: string;
}
