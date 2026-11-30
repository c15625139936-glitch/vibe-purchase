// contract-actions.ts · custom handlers（POST submit / GET export）
import type { TApiHandler, IHttpResponse } from "./types.js";
import type { IContractRepository } from "@vibe-purchase/repo";
import { apiErrors, mapToApiError } from "./errors.js";

function json(status: number, body: unknown, headers?: Record<string, string>): IHttpResponse {
  return { status, headers: { "content-type": "application/json", ...headers }, body };
}

export function handleContractSubmit(contractRepo: { submit?: (id: string) => Promise<unknown>; update?: (id: string, data: Record<string, unknown>) => Promise<unknown | null> }): TApiHandler {
  return async (_ctx, params) => {
    if (!params.id) throw apiErrors.badRequest("缺少合同 id");
    try {
      let result: unknown;
      if (typeof contractRepo.submit === "function") {
        result = await contractRepo.submit(params.id);
      } else if (typeof contractRepo.update === "function") {
        result = await contractRepo.update(params.id, { status: "submitted" });
      } else {
        throw apiErrors.server("repo 没实现 submit 也没 update");
      }
      return json(200, result);
    } catch (err) {
      throw mapToApiError(err);
    }
  };
}

export function handleContractExport(): TApiHandler {
  return async (_ctx, params) => {
    if (!params.id) throw apiErrors.badRequest("缺少合同 id");
    // 简化：直接返回占位 blob 元数据，后端生产环境实现真正导出
    return json(200, {
      filename: `contract-${params.id}.csv`,
      content: "id,status,total_amount\n...",
      contentType: "text/csv",
    });
  };
}
