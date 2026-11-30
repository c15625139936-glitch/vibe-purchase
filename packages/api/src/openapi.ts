// openapi.ts · 从 ResourceRegistry 生成 OpenAPI 3.0.3 JSON
import { ResourceRegistry } from "./core/resource.js";
import type { IResolvedModel } from "@vibe-purchase/model-core";
import { models } from "@vibe-purchase/model";

interface IOpenApiSpec {
  openapi: string;
  info: { title: string; version: string; description: string };
  paths: Record<string, Record<string, unknown>>;
  components?: Record<string, unknown>;
}

function findModelByTable(tableName: string): IResolvedModel | undefined {
  return models.find((m) => m.tableName === tableName);
}

function modelToSchema(model: IResolvedModel): Record<string, unknown> {
  const properties: Record<string, unknown> = {};
  const required: string[] = [];
  for (const [logical, col] of model.columnsByLogical) {
    if (col.virtual) continue;
    const prop: Record<string, unknown> = {
      type: "string",
      description: col.unique ? `${logical} (unique)` : logical,
    };
    if (logical === model.primaryKey) {
      required.push(logical);
      prop.format = "uuid";
    }
    properties[logical] = prop;
  }
  return { type: "object", properties, required };
}

function ensurePath(paths: Record<string, Record<string, unknown>>, key: string): Record<string, unknown> {
  let p = paths[key];
  if (!p) { p = {}; paths[key] = p; }
  return p;
}

export function generateOpenAPI(registry: ResourceRegistry): IOpenApiSpec {
  const paths: Record<string, Record<string, unknown>> = {};
  const schemas: Record<string, unknown> = {};

  for (const def of registry.all()) {
    const model = findModelByTable(def.tableName);
    const entityRef = `#/components/schemas/${def.tableName}`;

    if (model) schemas[def.tableName] = modelToSchema(model);

    const urlKey = `/api/${def.name}`;
    const detailKey = `/api/${def.name}/{id}`;

    if (def.policy.actions.includes("list")) {
      ensurePath(paths, urlKey).get = {
        summary: `列出 ${def.name}`,
        tags: [def.name],
        parameters: [
          { name: "limit", in: "query", schema: { type: "integer", default: 20 } },
          { name: "offset", in: "query", schema: { type: "integer", default: 0 } },
          { name: "sort", in: "query", schema: { type: "string", example: "-createdAt" } },
          ...(def.policy.searchFields ? [{ name: "q", in: "query", schema: { type: "string" } }] : []),
        ],
        responses: {
          200: { description: "OK", content: { "application/json": { schema: { type: "object", properties: { items: { type: "array", items: { $ref: entityRef } }, total: { type: "integer" } } } } } },
        },
      };
    }

    if (def.policy.actions.includes("create")) {
      ensurePath(paths, urlKey).post = {
        summary: `创建 ${def.name}`,
        tags: [def.name],
        requestBody: { required: true, content: { "application/json": { schema: { type: "object" } } } },
        responses: { 201: { description: "Created", headers: { Location: { schema: { type: "string" } } } } },
      };
    }

    if (def.policy.actions.includes("get")) {
      ensurePath(paths, detailKey).get = {
        summary: `获取 ${def.name} 详情`,
        tags: [def.name],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        responses: { 200: { description: "OK", content: { "application/json": { schema: { $ref: entityRef } } } }, 404: { description: "Not Found" } },
      };
    }

    if (def.policy.actions.includes("update")) {
      ensurePath(paths, detailKey).put = {
        summary: `更新 ${def.name}`,
        tags: [def.name],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        requestBody: { required: true, content: { "application/json": { schema: { type: "object" } } } },
        responses: { 200: { description: "OK" } },
      };
    }

    if (def.policy.actions.includes("remove")) {
      ensurePath(paths, detailKey).delete = {
        summary: `删除 ${def.name}`,
        tags: [def.name],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        responses: { 204: { description: "No Content" } },
      };
    }

    if (def.policy.customActions) {
      for (const action of def.policy.customActions) {
        const customKey = `/api/${def.name}/{id}/${action}`;
        ensurePath(paths, customKey).post = {
          summary: `${def.name} · ${action}`,
          tags: [def.name, "custom"],
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
          responses: { 200: { description: "OK" } },
        };
        if (action === "export") {
          ensurePath(paths, customKey).get = {
            summary: `导出 ${def.name}`,
            tags: [def.name, "custom"],
            parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
            responses: { 200: { description: "文件下载元数据" } },
          };
          const entry = paths[customKey];
          delete (entry as Record<string, unknown>).post;
        }
      }
    }
  }

  return {
    openapi: "3.0.3",
    info: { title: "Vibe Purchase API", version: "0.1.0", description: "采购业务 REST API（自动生成）" },
    paths,
    components: { schemas },
  };
}
