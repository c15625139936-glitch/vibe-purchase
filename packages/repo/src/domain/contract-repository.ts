// src/domain/contract-repository.ts · submit 状态机 + listWithItems 自动拼装
import { fromRow, toRow } from "@vibe-purchase/model-core";
import type { IResolvedModel } from "@vibe-purchase/model-core";
import type { IDbClient, IFilter } from "@vibe-purchase/db-core";
import { createModelRepository, type IModelRepository } from "../core/model-repository.js";

export interface IContractWithItems {
  [key: string]: unknown; // 合同所有字段 (snake → camel)
  items: Array<Record<string, unknown>>; // 明细行
}

export interface IContractRepository extends IModelRepository<Record<string, unknown>> {
  /** draft → submitted；非 draft 二次提交 → 409 */
  submit(contractId: string): Promise<Record<string, unknown>>;
  /** list + 自动拼装 items */
  listWithItems(
    filter?: IFilter,
    pagination?: { page?: number; pageSize?: number },
  ): Promise<{ items: IContractWithItems[]; total: number }>;
  /** get + 自动拼装 items */
  getWithItems(id: string): Promise<IContractWithItems | null>;
}

export interface IContractRepositoryParams {
  contractModel: IResolvedModel;
  contractItemModel: IResolvedModel;
  client: IDbClient;
}

export function createContractRepository(
  params: IContractRepositoryParams,
): IContractRepository {
  const { contractModel, contractItemModel, client } = params;
  const base = createModelRepository({ model: contractModel, client });

  async function submit(contractId: string): Promise<Record<string, unknown>> {
    const existing = await base.get(contractId);
    if (!existing) {
      throw Object.assign(new Error("合同不存在"), { code: "notFound", status: 404 });
    }
    if (existing.status !== "draft") {
      throw Object.assign(new Error(`只有 draft 状态才能提交（当前：${existing.status}）`), {
        code: "conflict",
        status: 409,
      });
    }
    const updated = await base.update(contractId, { status: "submitted" });
    if (!updated) throw Object.assign(new Error("update 后查不到自己"), { code: "server" });
    return updated;
  }

  async function joinItems(contractIds: string[]): Promise<Map<string, Record<string, unknown>[]>> {
    const byContract = new Map<string, Record<string, unknown>[]>();
    if (contractIds.length === 0) return byContract;

    // 查询所有明细行
    const res = await client.select(contractItemModel.tableName, {
      and: [
        { field: "contract_id", op: "in", value: contractIds },
      ],
    });
    if (!res.ok) return byContract;

    for (const row of res.value.rows) {
      const camel = fromRow(contractItemModel, row);
      const cid = row.contract_id as string;
      if (!byContract.has(cid)) byContract.set(cid, []);
      byContract.get(cid)!.push(camel);
    }

    // 按 line_no 排序
    for (const [, items] of byContract) {
      items.sort((a, b) => Number(a.lineNo) - Number(b.lineNo));
    }
    return byContract;
  }

  async function listWithItems(
    filter?: IFilter,
    pagination?: { page?: number; pageSize?: number },
  ): Promise<{ items: IContractWithItems[]; total: number }> {
    const { items: contracts, total } = await base.list(filter, pagination);
    const ids = contracts.map((c) => c.id as string);
    const itemMap = await joinItems(ids);
    return {
      items: contracts.map((c) => ({
        ...c,
        items: itemMap.get(c.id as string) ?? [],
      })),
      total,
    };
  }

  async function getWithItems(id: string): Promise<IContractWithItems | null> {
    const contract = await base.get(id);
    if (!contract) return null;
    const itemMap = await joinItems([id]);
    return { ...contract, items: itemMap.get(id) ?? [] };
  }

  return { ...base, submit, listWithItems, getWithItems };
}
