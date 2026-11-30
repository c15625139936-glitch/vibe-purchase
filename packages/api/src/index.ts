// index.ts · 统一导出
export { createContext, withRequest, type IAppContext } from "./context.js";
export {
  ResourceRegistry, createResourceRegistry,
  type IResourceDef, type IResourcePolicy, type TResourceAction,
} from "./core/resource.js";
export { matchRoute, actionKeyToPolicyAction } from "./core/router.js";
export { parseQueryString, applyResourcePolicy, type IListQuery } from "./core/query.js";
export { ApiError, apiErrors, mapToApiError } from "./errors.js";
export {
  buildDefaultHandlers,
  handleList, handleGet, handleCreate, handleUpdate, handleRemove,
} from "./core/handlers.js";
export { createApi, type IApi, type ICreateApiOptions } from "./api.js";
export { registerAllResources } from "./resources.js";
export { generateOpenAPI } from "./openapi.js";
export {
  handleContractSubmit, handleContractExport,
} from "./contract-actions.js";
export type { IHttpRequest, IHttpResponse, TApiHandler, IRouteParams, TMethod } from "./types.js";
