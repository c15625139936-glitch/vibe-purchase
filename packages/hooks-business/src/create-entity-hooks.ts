// create-entity-hooks.ts · 工厂：给一个 model + http，生成 5 个 hooks + keys + writeSchema
import type { IResolvedModel } from "@vibe-purchase/model-core";
import type { IHttpClient } from "@vibe-purchase/request";
import { useQuery, useMutation } from "@vibe-purchase/request-react";
import { createEntityApi, type IEntityApi } from "./entity-api.js";
import { keys as _keys } from "./keys.js";
import { getCreateSchema, getUpdateSchema, validateCreate, validateUpdate } from "./write-schema.js";
import type { IAppError } from "./errors.js";

export interface IListParams { [key: string]: unknown; }
export interface IUseListReturn<T> {
  items: T[] | undefined; total: number | undefined;
  loading: boolean; error: IAppError | null; refetch: () => void;
}
export interface IUseDetailReturn<T> {
  item: T | undefined | null; loading: boolean;
  error: IAppError | null; refetch: () => void;
}
export interface IUseMutateReturn<T> {
  loading: boolean;
  error: IAppError | null;
  mutate: (payload?: unknown, headers?: Record<string, string>) => Promise<T>;
}

export function createEntityHooks<T extends Record<string, unknown>>(
  model: IResolvedModel,
  http: IHttpClient,
) {
  const api: IEntityApi<T> = createEntityApi<T>(model, http);
  const resourcePathName = model.tableName;
  const listPrefix = _keys.listPrefix(resourcePathName);
  const detailPrefix = _keys.detailPrefix(resourcePathName);

  return {
    keys: { resource: resourcePathName, listPrefix, detailPrefix },
    writeSchema: { create: getCreateSchema(model), update: getUpdateSchema(model) },

    useList(params?: IListParams): IUseListReturn<T> {
      const key = _keys.list(resourcePathName, params);
      const { data, error, loading, refetch } = useQuery<{ items: T[]; total: number }>(
        key,
        async () => api.list(params),
      );
      return {
        items: data?.items, total: data?.total, loading,
        error: error as IAppError | null, refetch,
      };
    },

    useDetail(id: string | undefined): IUseDetailReturn<T> {
      const key = id ? _keys.detail(resourcePathName, id) : `detail/${resourcePathName}/__skip__`;
      const { data, error, loading, refetch } = useQuery<T | null>(
        key,
        async () => api.detail(id!),
        { enabled: !!id },
      );
      return { item: data, loading, error: error as IAppError | null, refetch };
    },

    useCreate(): IUseMutateReturn<T> {
      const { mutate, pending, error } = useMutation<unknown, T>({
        mutationFn: async (payload: unknown) => {
          const v = validateCreate(model, payload);
          if (!v.ok) throw v.error;
          return api.create(v.data);
        },
        invalidates: [listPrefix, detailPrefix],
      });
      return {
        loading: pending,
        error: error as IAppError | null,
        mutate: mutate as (payload?: unknown, headers?: Record<string, string>) => Promise<T>,
      };
    },

    useUpdate(id?: string): IUseMutateReturn<T> {
      const { mutate, pending, error } = useMutation<unknown, T>({
        mutationFn: async (patch: unknown) => {
          if (!id) throw new Error("useUpdate: id 未提供");
          const merged = { ...(patch as Record<string, unknown>), [model.primaryKey]: id };
          const v = validateUpdate(model, merged);
          if (!v.ok) throw v.error;
          const { [model.primaryKey]: _pk, ...rest } = v.data as Record<string, unknown>;
          return api.update(id, rest);
        },
        invalidates: [listPrefix, id ? `${detailPrefix}${id}` : detailPrefix],
      });
      return {
        loading: pending,
        error: error as IAppError | null,
        mutate: mutate as (patch?: unknown, headers?: Record<string, string>) => Promise<T>,
      };
    },

    useRemove(): IUseMutateReturn<void> {
      const { mutate, pending, error } = useMutation<string, void>({
        mutationFn: async (id: string) => { await api.remove(id); },
        invalidates: [listPrefix],
      });
      return {
        loading: pending,
        error: error as IAppError | null,
        mutate: mutate as (id?: unknown) => Promise<void>,
      };
    },
  };
}
