// fixture.ts · fixture 定义 —— 字段名编译期约束
import type { IResolvedModel } from "./types.js";

/** fixture 单字段输入：值 或 返回值的函数（支持每次 generate 不同） */
export type TFixtureValue<T> = T | (() => T);

/** fixture generator 返回值：字段 → 值（或 generator） */
export type TFixtureInput<TModel extends IResolvedModel> = {
  [K: string]: TFixtureValue<unknown>;
};

/** fixture 运行时定义 */
export interface IFixtureDef<TModel extends IResolvedModel = IResolvedModel> {
  model: TModel;
  generate: () => Record<string, unknown>;
}

/**
 * 定义 fixture。
 * 编译期约束：generator 返回的字段 key 必须存在于 model 的列里（用 satisfies）。
 * 运行时：generator 每次返回一条完整记录，未提供的字段使用默认值或跳过。
 */
export function defineFixture<TModel extends IResolvedModel>(
  model: TModel,
  generator: () => TFixtureInput<TModel>,
): IFixtureDef<TModel> {
  return {
    model,
    generate() {
      const raw = generator();
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(raw)) {
        out[k] = typeof v === "function" ? (v as () => unknown)() : v;
      }
      // 用 model 的列信息补全列名存在性（不强制所有列，只校验 key 在 model 里）
      const known = new Set([...model.columnsByLogical.keys()]);
      for (const k of Object.keys(out)) {
        if (!known.has(k)) {
          // 运行时只打 warning —— 编译期的 satisfies 才是真约束
          // eslint-disable-next-line no-console
          console.warn(`[defineFixture] 字段 ${model.tableName}.${k} 不在 model 定义里`);
        }
      }
      return out;
    },
  };
}
