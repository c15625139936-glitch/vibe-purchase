// contract-actions.ts · 合同专属动作（提交 / 导出模板）
import { useCallback } from "react";
import type { IHttpClient } from "@vibe-purchase/request";
import { useMutation } from "@vibe-purchase/request-react";
import type { IAppError } from "./errors.js";

function genIdempotencyKey(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export interface ISubmitContractPayload {
  id: string;
  [key: string]: unknown;
}

export function useSubmitContract(http: IHttpClient) {
  const submit = useCallback(
    async (payload: ISubmitContractPayload): Promise<unknown> => {
      const key = genIdempotencyKey();
      return http.post(`/contracts/${payload.id}/submit`, { ...payload, idempotencyKey: key }, {
        headers: { "Idempotency-Key": key },
      });
    },
    [http],
  );

  const { mutate, pending, error } = useMutation<ISubmitContractPayload, unknown>({
    mutationFn: submit,
    invalidates: ["list/contract", "detail/contract/"],
  });

  return {
    submit: mutate as (payload: ISubmitContractPayload) => Promise<unknown>,
    pending,
    error: error as IAppError | null,
  };
}

export interface IExportTemplateResult {
  filename: string;
  content: string;
}

export function useExportTemplate(http: IHttpClient) {
  const exportTemplate = useCallback(
    async (resource: string): Promise<IExportTemplateResult> => {
      const data = await http.get<{ filename: string; content: string }>(`/templates/${resource}`);
      return { filename: data.filename, content: data.content };
    },
    [http],
  );

  const { mutate, pending, error } = useMutation<string, IExportTemplateResult>({
    mutationFn: exportTemplate,
  });

  return {
    exportTemplate: mutate as (resource: string) => Promise<IExportTemplateResult>,
    pending,
    error: error as IAppError | null,
  };
}
