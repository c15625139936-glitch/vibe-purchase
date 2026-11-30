// index.tsx · hooks-business 统一导出
export { keys } from "./keys.js";
export { getCreateSchema, getUpdateSchema, validateCreate, validateUpdate } from "./write-schema.js";
export type { IAppError, TErrorKind } from "./errors.js";
export { zodErrorToAppError } from "./errors.js";
export type { IEntityApi, IListResult } from "./entity-api.js";
export { createEntityApi, resourcePath } from "./entity-api.js";
export { createEntityHooks } from "./create-entity-hooks.js";
export type {
  IUseListReturn, IUseDetailReturn, IUseMutateReturn, IListParams,
} from "./create-entity-hooks.js";
export { createProcurementHooks } from "./procurement-hooks.js";
export type { IProcurementHooks, IEntityHooksBundle } from "./procurement-hooks.js";
export { useSubmitContract, useExportTemplate } from "./contract-actions.js";
export type { ISubmitContractPayload, IExportTemplateResult } from "./contract-actions.js";
export { AuthProvider, useAuth } from "./AuthProvider.js";
export type { IAuthContext, IAuthUser, TAuthStatus, ITokenStore } from "./AuthProvider.js";
export { useIndependentLogin, useIndependentRegister } from "./auth-hooks.js";
export { createBusinessRuntime } from "./business-runtime.js";
export type { IBusinessRuntime, IBusinessRuntimeOptions, TBusinessMode } from "./business-runtime.js";
export { ProcurementHooksProvider, useProcurement } from "./ProcurementHooksProvider.js";
