// model.ts · model-core spec → db-core 元数据（type-only import model-core）
import type { IResolvedModel, IColumnSpec, IIndexSpec } from "@vibe-purchase/model-core";

// ──────────── Postgres 类型映射 ────────────

function columnTypeToPg(col: IColumnSpec): string {
  switch (col.type) {
    case "uuid": return "uuid";
    case "varchar": return `varchar(${col.length ?? 255})`;
    case "text": return "text";
    case "int": return "integer";
    case "bigint": return "bigint";
    case "numeric": {
      const p = col.precision ?? 18;
      const s = col.scale ?? 2;
      return `numeric(${p},${s})`;
    }
    case "boolean": return "boolean";
    case "timestamptz": return "timestamptz";
    case "date": return "date";
    case "jsonb": return "jsonb";
    default: return "text";
  }
}

// ──────────── 对外接口 ────────────

export interface IDbColumnSpec {
  name: string;
  logicalName: string;
  type: string;              // Postgres DDL 片段，如 "varchar(32)" / "numeric(18,4)" / "uuid"
  nullable: boolean;
  default?: unknown;
  references?: { table: string; column: string };
  unique?: boolean;
  description?: string;
}

export interface IDbIndexSpec {
  name: string;
  columns: string[];         // snake_case
  unique?: boolean;
  partialCondition?: string;
}

export interface IDbTableSpec {
  tableName: string;
  columns: IDbColumnSpec[];
  indexes: IDbIndexSpec[];
  primaryKey: string;        // snake_case 列名
}

/** 把 model-core 的 IResolvedModel 转成 db-core 可用的 DB 元数据 */
export function fromModelSpec(model: IResolvedModel): IDbTableSpec {
  const columns: IDbColumnSpec[] = [];
  for (const col of model.columnsByLogical.values()) {
    columns.push({
      name: col.name,
      logicalName: col.logicalName,
      type: columnTypeToPg(col),
      nullable: col.nullable,
      default: col.default,
      references: col.references,
      unique: col.unique,
      description: col.description,
    });
  }
  const indexes: IDbIndexSpec[] = [];
  for (const idx of model.indexes) {
    if (!idx.name) continue; // defineModel 对部分索引要求 name，但运行时仍有 undefined 防御
    indexes.push({
      name: idx.name,
      columns: idx.columns,
      unique: idx.unique,
      partialCondition: idx.partialCondition,
    });
  }
  return {
    tableName: model.tableName,
    columns,
    indexes,
    primaryKey: model.primaryKey,
  };
}
