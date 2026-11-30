// index-coverage.ts · 查询过滤器的索引覆盖断言
import type { IFilter, IFilterCondition } from "./query-plan.js";

export interface IIndexRef {
  name: string;
  columns: string[];
  unique?: boolean;
  partialCondition?: string;
}

export interface IIndexCoverageResult {
  /** 被至少一个索引的最左前缀命中的 filter 字段 */
  covered: string[];
  /** 没被任何索引覆盖的字段（repo 层可 warn 或强制） */
  missing: string[];
  /** 命中的部分索引名（若 filter 条件匹配 partialCondition 的列） */
  partialHit?: string;
}

function extractLeafFields(f: IFilterCondition | { and: IFilter[] } | { or: IFilter[] }): string[] {
  if ("and" in f) return f.and.flatMap(extractLeafFields);
  if ("or" in f) return f.or.flatMap(extractLeafFields);
  return [f.field];
}

/**
 * 检查 filter 条件的列是否被 indexes 的最左前缀覆盖。
 * 只认 snake_case 精确匹配，不做隐式转换。
 */
export function assertIndexCoverage(
  filter: IFilter | undefined,
  indexes: IIndexRef[],
  options: { ignoredIndexes?: string[] } = {},
): IIndexCoverageResult {
  const ignored = new Set(options.ignoredIndexes ?? []);
  const usable = indexes.filter((i) => !ignored.has(i.name));

  if (!filter) return { covered: [], missing: [] };

  const fields = [...new Set(extractLeafFields(filter as IFilterCondition))];

  const covered = new Set<string>();
  let partialHit: string | undefined;

  for (const idx of usable) {
    // 最左前缀命中：fields 中至少一个在 idx.columns 的开头
    for (const field of fields) {
      if (idx.columns[0] === field) {
        covered.add(field);
      }
    }
    if (idx.partialCondition && !partialHit) {
      // 简单启发式：partialCondition 字符串包含 filter 的某个字段名就算命中
      const fieldInPartial = fields.find((f) => idx.partialCondition!.includes(f));
      if (fieldInPartial) {
        partialHit = idx.name;
      }
    }
  }

  const missing = fields.filter((f) => !covered.has(f));

  return {
    covered: [...covered],
    missing,
    partialHit,
  };
}
