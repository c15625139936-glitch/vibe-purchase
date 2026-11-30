只完成 S03，创建 packages/contracts，依赖只允许 types。
产出：
- supplier.ts / material-category.ts / material.ts / pricing.ts / contract.ts
- auth.ts / api.ts / contract-template.ts / index.ts
要求：
1) 枚举与 model 层保持同名同值；zod schema 覆盖字段长度、正则、枚举；
2) IPageResponse<T>、EApiErrorCode、IApiErrorBody（code/message/requestId/fields）；
3) 注册/登录请求 schema：username 3-32、密码 8-72、显示名 2-40；
4) IAuthUser/IAuthSession；
5) 合同模板参数类型与占位符清单；
6) 不写存储字段（varchar/numeric），存储只由 model 负责。
每条 schema 至少一个 accept / 一个 reject 单测。
完成后跑 typecheck/test/build 与约定检查。
