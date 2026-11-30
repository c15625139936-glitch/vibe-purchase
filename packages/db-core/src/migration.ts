// migration.ts · 快照 diff（只生成加法，破坏性变更抛错）
import type { IDbTableSpec, IDbColumnSpec, IDbIndexSpec } from "./model.js";
import { DestructiveChangeError, type IDestructiveChange } from "./errors.js";

export interface IDbSnapshot {
  tables: Record<string, IDbTableSpec>;
}

export interface IMigrationPlan {
  addTables: IDbTableSpec[];
  addColumns: { table: string; column: IDbColumnSpec }[];
  addIndexes: { table: string; index: IDbIndexSpec }[];
  // 声明：db-core 只生成加法
  dropTables: [];
  dropColumns: [];
  alterTypes: [];
  alterNullable: [];
}

/**
 * 比较两个 schema 快照，生成迁移计划。
 * 规则：只允许 ADD 操作；任何 DROP / 改类型 / 改 NOT NULL 都进 destructive 并抛 DestructiveChangeError。
 */
export function diffSnapshots(
  before: IDbSnapshot,
  after: IDbSnapshot,
): IMigrationPlan {
  const addTables: IDbTableSpec[] = [];
  const addColumns: { table: string; column: IDbColumnSpec }[] = [];
  const addIndexes: { table: string; index: IDbIndexSpec }[] = [];
  const destructive: IDestructiveChange[] = [];

  const beforeTables = Object.keys(before.tables);
  const afterTables = Object.keys(after.tables);

  // 新增表
  for (const tName of afterTables) {
    if (!before.tables[tName] && after.tables[tName]) {
      addTables.push(after.tables[tName]);
    }
  }

  // 删表 → 破坏性
  for (const tName of beforeTables) {
    if (!after.tables[tName]) {
      destructive.push({
        kind: "dropTable",
        table: tName,
        message: "目标 schema 不再包含此表",
      });
    }
  }

  // 逐表 diff 列 + 索引（忽略表顺序调整，表名相同即认为是同一张表）
  for (const tName of afterTables) {
    const afterTable = after.tables[tName];
    const beforeTable = before.tables[tName];
    if (!afterTable) continue; // TS 2345：Record 访问结果可能 undefined
    if (!beforeTable) continue; // 新表已处理

    const beforeCols = new Map(beforeTable.columns.map((c) => [c.name, c]));
    const afterCols = new Map(after.tables[tName]!.columns.map((c) => [c.name, c]));

    // 新增列
    for (const [cName, col] of afterCols) {
      if (!beforeCols.has(cName)) {
        addColumns.push({ table: tName, column: col });
      }
    }

    // 删列 → 破坏性
    for (const [cName] of beforeCols) {
      if (!afterCols.has(cName)) {
        destructive.push({
          kind: "dropColumn",
          table: tName,
          column: cName,
          message: "目标 schema 不再包含此列",
        });
      }
    }

    // 改类型
    for (const [cName, afterCol] of afterCols) {
      const beforeCol = beforeCols.get(cName);
      if (!beforeCol) continue;
      if (beforeCol.type !== afterCol.type) {
        destructive.push({
          kind: "alterType",
          table: tName,
          column: cName,
          message: `${beforeCol.type} → ${afterCol.type}`,
        });
      } else if (!afterCol.nullable && beforeCol.nullable && afterCol.default === undefined) {
        // nullable → NOT NULL 且无默认值 → 破坏性
        destructive.push({
          kind: "alterNullableRemove",
          table: tName,
          column: cName,
          message: "nullable → NOT NULL 无默认值",
        });
      }
    }

    // 新增索引（按 name 对比；删索引不进 destructive，因为索引可自由删）
    const beforeIdx = new Set(beforeTable.indexes.map((i) => i.name));
    for (const idx of after.tables[tName]!.indexes) {
      if (!beforeIdx.has(idx.name)) {
        addIndexes.push({ table: tName, index: idx });
      }
    }
  }

  if (destructive.length > 0) {
    throw new DestructiveChangeError(destructive);
  }

  return {
    addTables,
    addColumns,
    addIndexes,
    dropTables: [],
    dropColumns: [],
    alterTypes: [],
    alterNullable: [],
  };
}
