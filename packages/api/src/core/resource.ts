// core/resource.ts · Resource 显式注册 + 动作策略 + URL 别名
export type TResourceAction = "list" | "get" | "create" | "update" | "remove";

export interface IResourcePolicy {
  /** 显式允许的动作集合；不出现的 = 404 */
  actions: TResourceAction[];
  maxLimit?: number;          // list 的最大 pageSize（防止扫库）
  writable?: string[];        // create/update 允许写入的字段（空=全部）
  readable?: string[];        // list/get 返回字段（空=全部）
  searchFields?: string[];    // ?q= 关键字在哪几个字段搜
  customActions?: string[];   // /:id/:action 形式的自定义动作（submit/export）
}

export interface IResourceDef {
  /** URL 名：suppliers, material-categories（蛇形） */
  name: string;
  /** 映射到的 model.tableName：supplier, material_category */
  tableName: string;
  policy: IResourcePolicy;
}

export class ResourceRegistry {
  private resources = new Map<string, IResourceDef>();
  /** name → tableName 查找表（suppliers → supplier） */
  private urlAliasTable = new Map<string, IResourceDef>();

  register(def: IResourceDef): this {
    this.resources.set(def.tableName, def);
    this.urlAliasTable.set(def.name, def);
    return this;
  }

  /** URL 名（suppliers）→ def */
  findByName(urlName: string): IResourceDef | undefined {
    return this.urlAliasTable.get(urlName);
  }

  /** tableName → def */
  findByTable(tableName: string): IResourceDef | undefined {
    return this.resources.get(tableName);
  }

  /** 列出所有已注册的 resource defs（openapi 生成用） */
  all(): IResourceDef[] {
    return [...this.urlAliasTable.values()];
  }
}

export function createResourceRegistry(): ResourceRegistry {
  return new ResourceRegistry();
}
