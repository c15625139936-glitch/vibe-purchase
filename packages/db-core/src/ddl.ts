// ddl.ts · 生成 Postgres DDL（依赖 model.ts）
import type { IDbTableSpec } from "./model.js";

function sqlIdentifier(name: string): string {
  // 双引号包一下，防止关键字冲突
  return `"${name}"`;
}

function sqlDefault(v: unknown): string {
  if (v === undefined) return "";
  if (v === null) return "NULL";
  if (typeof v === "number") return String(v);
  if (typeof v === "boolean") return v ? "true" : "false";
  if (typeof v === "string") return `'${v.replace(/'/g, "''")}'`;
  return `'${String(v).replace(/'/g, "''")}'`;
}

export function generateCreateTable(table: IDbTableSpec): string {
  const lines: string[] = [];
  for (const col of table.columns) {
    let line = `  ${sqlIdentifier(col.name)} ${col.type}`;
    if (!col.nullable) line += " NOT NULL";
    if (col.default !== undefined) line += ` DEFAULT ${sqlDefault(col.default)}`;
    if (col.unique) line += " UNIQUE";
    lines.push(line);
  }
  // 主键
  lines.push(`  PRIMARY KEY (${sqlIdentifier(table.primaryKey)})`);
  // 外键约束（显式 references 会单独加）
  for (const col of table.columns) {
    if (col.references) {
      lines.push(
        `  FOREIGN KEY (${sqlIdentifier(col.name)}) REFERENCES `
        + `${sqlIdentifier(col.references.table)}(${sqlIdentifier(col.references.column)})`,
      );
    }
  }
  return `CREATE TABLE ${sqlIdentifier(table.tableName)} (\n${lines.join(",\n")}\n);`;
}

export function generateCreateIndex(table: IDbTableSpec): string[] {
  const out: string[] = [];
  for (const idx of table.indexes) {
    const cols = idx.columns.map(sqlIdentifier).join(", ");
    let sql = `CREATE ${idx.unique ? "UNIQUE " : ""}INDEX ${sqlIdentifier(idx.name)} `
      + `ON ${sqlIdentifier(table.tableName)} (${cols})`;
    if (idx.partialCondition) {
      sql += ` WHERE ${idx.partialCondition}`;
    }
    sql += ";";
    out.push(sql);
  }
  return out;
}

/** 按表数组顺序输出（调用方保证外键拓扑） */
export function generateSchemaDDL(tables: IDbTableSpec[]): string[] {
  const out: string[] = [];
  for (const t of tables) {
    out.push(generateCreateTable(t));
    out.push(...generateCreateIndex(t));
  }
  return out;
}
