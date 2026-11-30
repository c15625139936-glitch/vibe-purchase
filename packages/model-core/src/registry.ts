// registry.ts · 按外键拓扑排序 + 检测未知引用 / 环
import type { IResolvedModel } from "./types.js";
import { RegistryError } from "./errors.js";

export class ModelRegistry {
  private readonly models = new Map<string, IResolvedModel>();

  register(model: IResolvedModel): void {
    this.models.set(model.tableName, model);
  }

  has(tableName: string): boolean {
    return this.models.has(tableName);
  }

  get(tableName: string): IResolvedModel | undefined {
    return this.models.get(tableName);
  }

  all(): IResolvedModel[] {
    return [...this.models.values()];
  }

  /**
   * 按外键拓扑排序 —— 被依赖的表排在前面（先建表无外键冲突）。
   * 同时校验：
   *  1) 所有 references.table 都已注册 → 未知引用
   *  2) 无循环依赖 → 抛 RegistryError
   */
  sortedByFk(): IResolvedModel[] {
    // 1. 收集依赖图：table → Set<依赖的表>
    const deps = new Map<string, Set<string>>();
    for (const [tbl, model] of this.models) {
      const depSet = new Set<string>();
      for (const col of model.columnsByLogical.values()) {
        if (col.references) {
          if (!this.models.has(col.references.table)) {
            throw new RegistryError(
              `表 ${tbl} 引用了未注册的表 ${col.references.table}`,
              { from: tbl, references: col.references.table },
            );
          }
          if (col.references.table !== tbl) {
            depSet.add(col.references.table);
          }
        }
      }
      deps.set(tbl, depSet);
    }

    // 2. Kahn 拓扑排序
    const inDegree = new Map<string, number>();
    for (const tbl of this.models.keys()) inDegree.set(tbl, 0);
    for (const [, ds] of deps) {
      for (const d of ds) {
        inDegree.set(d, (inDegree.get(d) ?? 0) + 1);
      }
    }
    // Kahn 反一下：我们需要"被依赖的先" → 入度 0 = 不依赖任何其他表
    // 入度定义调整：这里 deps[A] = A 依赖的表集合；换做反向边
    // 重新计算：每个表的入度 = 有多少表依赖我
    const reverseIn = new Map<string, number>();
    for (const tbl of this.models.keys()) reverseIn.set(tbl, 0);
    for (const [, ds] of deps) {
      for (const d of ds) {
        reverseIn.set(d, (reverseIn.get(d) ?? 0) + 1);
      }
    }

    // 队列：入度为 0 的（被谁都不依赖的先出 —— 不对，我们要被依赖的先）
    // 再想想：用户建表顺序应该是"无外键的先建"
    // deps[A] = A 依赖的表集合 → 入度(A) = deps[A].size
    const selfIn = new Map<string, number>();
    for (const [tbl, ds] of deps) selfIn.set(tbl, ds.size);

    const queue: string[] = [];
    for (const [tbl, deg] of selfIn) if (deg === 0) queue.push(tbl);

    const sorted: string[] = [];
    while (queue.length > 0) {
      const cur = queue.shift()!;
      sorted.push(cur);
      // 所有依赖 cur 的表，入度 -1
      for (const [tbl, ds] of deps) {
        if (ds.has(cur)) {
          const newDeg = (selfIn.get(tbl) ?? 1) - 1;
          selfIn.set(tbl, newDeg);
          if (newDeg === 0) queue.push(tbl);
        }
      }
    }

    if (sorted.length !== this.models.size) {
      const cyclic = [...this.models.keys()].filter((t) => !sorted.includes(t));
      throw new RegistryError(
        `检测到循环外键依赖：${cyclic.join(", ")}`,
        { cyclic },
      );
    }

    return sorted.map((t) => this.models.get(t)!);
  }
}
