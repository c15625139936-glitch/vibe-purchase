# 领域建模 · vibe-purchase

> 本文档为采购系统领域口径唯一真源。字段名一律 camelCase；编码/金额精度/状态机后续实现必须与本文件一致。

## 0. 总览

本系统是一套**采购管理**应用，覆盖主数据维护 → 定价 → 合同签署 → 合同履约的全链路。不含 ERP 对接、不含审批工作流引擎、不含预算模块。

7 张表 + 依赖方向（无环、严格单向）：

```
User ──┐
       ├── Contract ──→ ContractLine ──┬──→ Material ──→ Category
       │                               └──→ Pricing ───→ Supplier
       │                                                └──→ Material
       └── Pricing ───→ Supplier + Material
```

| # | 表名 | 中文名 | 核心职责 |
|---|---|---|---|
| 1 | Supplier | 供应商 | 供应商主数据 |
| 2 | Category | 物料品类 | 物料的分类标签（扁平） |
| 3 | Material | 物料 | 可被采购的具体物料 |
| 4 | Pricing | 定价 | 某供应商对某物料在某时间段的有效价格 |
| 5 | Contract | 合同 | 一份采购合同（PO/NDA） |
| 6 | ContractLine | 合同明细 | 合同里的每一条物料 + 数量 + 单价 |
| 7 | User | 用户 | 系统登录者，带角色标签 |

---

## 1. Supplier 供应商

| 字段 | 类型 | 必填 | 业务含义 |
|---|---|---|---|
| id | string (UUID) | ✅ | 主键 |
| supplierCode | string | ✅ | 供应商编码，规则 `SUP\d{4}`，唯一 |
| name | string | ✅ | 供应商全称 |
| shortName | string | ❌ | 供应商简称 |
| contactName | string | ❌ | 联系人姓名 |
| contactPhone | string | ❌ | 联系人电话 |
| contactEmail | string | ❌ | 联系人邮箱 |
| taxId | string | ❌ | 税号 |
| address | string | ❌ | 注册地址 |
| status | SupplierStatus | ✅ | 状态（见 §8） |
| remark | string | ❌ | 备注 |
| createdAt | string (ISO) | ✅ | 创建时间 |
| updatedAt | string (ISO) | ✅ | 最后更新时间 |

**约束：**
- PRIMARY KEY (id)
- UNIQUE (supplierCode)
- INDEX (name)
- 被 Pricing 或 ContractLine 引用时**不可删除**，只能把 status 置为 `inactive`。

---

## 2. Category 物料品类

| 字段 | 类型 | 必填 | 业务含义 |
|---|---|---|---|
| id | string (UUID) | ✅ | 主键 |
| categoryCode | string | ✅ | 品类编码，规则 `CAT\d{4}`，唯一 |
| name | string | ✅ | 品类名称 |
| description | string | ❌ | 描述 |
| status | CategoryStatus | ✅ | 状态（见 §8） |
| createdAt | string (ISO) | ✅ | 创建时间 |
| updatedAt | string (ISO) | ✅ | 最后更新时间 |

**约束：**
- PRIMARY KEY (id)
- UNIQUE (categoryCode)
- 扁平结构，不支持父子层级；禁用即为停用，不做级联停用。
- 被 Material 引用时不可删除。

---

## 3. Material 物料

| 字段 | 类型 | 必填 | 业务含义 |
|---|---|---|---|
| id | string (UUID) | ✅ | 主键 |
| materialCode | string | ✅ | 物料编码（系统唯一人工码） |
| name | string | ✅ | 物料名称 |
| categoryId | string | ✅ | 外键 → Category.id |
| spec | string | ❌ | 规格型号 |
| unit | string | ✅ | 计量单位（个 / 台 / kg …） |
| status | MaterialStatus | ✅ | 状态（见 §8） |
| createdAt | string (ISO) | ✅ | 创建时间 |
| updatedAt | string (ISO) | ✅ | 最后更新时间 |

**约束：**
- PRIMARY KEY (id)
- UNIQUE (materialCode)
- FOREIGN KEY (categoryId) REFERENCES Category(id)
- INDEX (categoryId)
- 被 Pricing 或 ContractLine 引用时不可删除。

---

## 4. Pricing 定价

| 字段 | 类型 | 必填 | 业务含义 |
|---|---|---|---|
| id | string (UUID) | ✅ | 主键 |
| supplierId | string | ✅ | 外键 → Supplier.id |
| materialId | string | ✅ | 外键 → Material.id |
| unitPrice | string | ✅ | 单价，字符串形式，保留 4 位小数 |
| effectiveFrom | string (ISO date) | ✅ | 生效开始日期 |
| effectiveTo | string (ISO date) | ❌ | 生效结束日期，空表示至今有效 |
| remark | string | ❌ | 备注 |
| createdAt | string (ISO) | ✅ | 创建时间 |
| updatedAt | string (ISO) | ✅ | 最后更新时间 |

**约束：**
- PRIMARY KEY (id)
- FOREIGN KEY (supplierId) REFERENCES Supplier(id)
- FOREIGN KEY (materialId) REFERENCES Material(id)
- INDEX (supplierId, materialId)
- **业务不变量**：同一 supplierId + materialId 的两条记录，时间区间**不得重叠**。区间定义为 `[effectiveFrom, effectiveTo)`；effectiveTo 为空时按"无穷大"处理。新定价必须满足 `new.effectiveFrom >= max(existing.effectiveTo IS NULL ? ∞ : effectiveTo)` 才能插入。
- 单价精度 4 位小数：`numeric(18, 4)`。

---

## 5. Contract 合同

| 字段 | 类型 | 必填 | 业务含义 |
|---|---|---|---|
| id | string (UUID) | ✅ | 主键 |
| contractNo | string | ✅ | 合同号，规则 `^(NDA|PO)-\d{4}-\d{6}$`，唯一 |
| contractType | "NDA" \| "PO" | ✅ | 合同类型：框架协议 / 采购订单 |
| supplierId | string | ✅ | 外键 → Supplier.id |
| title | string | ✅ | 合同标题 |
| totalAmount | string | ✅ | 合同总额，字符串形式，保留 2 位小数；= SUM(ContractLine.lineAmount) |
| signDate | string (ISO date) | ❌ | 签署日期 |
| effectiveDate | string (ISO date) | ❌ | 生效日期 |
| expiryDate | string (ISO date) | ❌ | 到期日期 |
| status | ContractStatus | ✅ | 状态（见 §8） |
| remark | string | ❌ | 备注 |
| createdBy | string | ✅ | 创建者 User.id |
| createdAt | string (ISO) | ✅ | 创建时间 |
| updatedAt | string (ISO) | ✅ | 最后更新时间 |

**约束：**
- PRIMARY KEY (id)
- UNIQUE (contractNo)
- FOREIGN KEY (supplierId) REFERENCES Supplier(id)
- INDEX (supplierId, status)
- INDEX (contractType, status)
- `contractNo` 的年份段取自 `signDate` 或创建时的年份；流水号 6 位，按同年同类型自增。
- `totalAmount` 由后端在写 ContractLine 时重算，前端只读。

---

## 6. ContractLine 合同明细

| 字段 | 类型 | 必填 | 业务含义 |
|---|---|---|---|
| id | string (UUID) | ✅ | 主键 |
| contractId | string | ✅ | 外键 → Contract.id |
| lineNo | number | ✅ | 行号，从 1 递增 |
| materialId | string | ✅ | 外键 → Material.id |
| pricingId | string | ❌ | 外键 → Pricing.id（本次定价来源，可为空表示手动输入） |
| quantity | string | ✅ | 数量，字符串形式，最多 3 位小数 |
| unitPrice | string | ✅ | 单价，字符串形式，4 位小数；取自信价或手动 |
| lineAmount | string | ✅ | 行金额，= quantity × unitPrice，保留 2 位小数 |
| remark | string | ❌ | 备注 |
| createdAt | string (ISO) | ✅ | 创建时间 |
| updatedAt | string (ISO) | ✅ | 最后更新时间 |

**约束：**
- PRIMARY KEY (id)
- UNIQUE (contractId, lineNo)
- FOREIGN KEY (contractId) REFERENCES Contract(id)
- FOREIGN KEY (materialId) REFERENCES Material(id)
- FOREIGN KEY (pricingId) REFERENCES Pricing(id)
- INDEX (contractId)
- **业务不变量**：`lineAmount = round(quantity * unitPrice, 2)`；**禁止浮点运算**，用 decimal 字符串乘法。
- **业务不变量**：Contract.totalAmount = SUM(ContractLine.lineAmount)，由后端保证。
- 合同状态进入 `submitted` 后，明细行**不得增删改**（只能作废合同再重建）。

---

## 7. User 用户

| 字段 | 类型 | 必填 | 业务含义 |
|---|---|---|---|
| id | string (UUID) | ✅ | 主键 |
| username | string | ✅ | 登录用户名，唯一 |
| email | string | ❌ | 邮箱，唯一 |
| displayName | string | ❌ | 显示名 |
| role | UserRole[] | ✅ | 角色标签数组，见 §8 |
| status | "active" \| "disabled" | ✅ | 账号状态 |
| lastLoginAt | string (ISO) | ❌ | 最近登录时间 |
| createdAt | string (ISO) | ✅ | 创建时间 |
| updatedAt | string (ISO) | ✅ | 最后更新时间 |

**约束：**
- PRIMARY KEY (id)
- UNIQUE (username)
- UNIQUE (email)
- 角色以标签数组存储，不建独立角色表；权限硬编码在前后端。

---

## 8. 状态枚举与状态迁移

### SupplierStatus 供应商状态

```
draft → active → inactive
              ↓
           blacklisted
```

| 当前 → 下一 | 条件 |
|---|---|
| draft → active | 填写完必填信息 |
| active → inactive | 主动停用 |
| active → blacklisted | 合规事件触发 |
| blacklisted → inactive | 黑名单解除 |

### CategoryStatus / MaterialStatus（同构）

```
draft → active → inactive
```

| 当前 → 下一 | 条件 |
|---|---|
| draft → active | 填写完必填信息 |
| active → inactive | 主动停用 |
| inactive → active | 重新启用 |

### ContractStatus 合同状态

```
draft → submitted → effective → archived
  │         │
  │         └──► rejected ──► draft（重走）
  │
  └──► void
```

| 当前 → 下一 | 条件 |
|---|---|
| draft → submitted | 至少有 1 条明细行 + 必填字段齐全 |
| submitted → rejected | 审核退回（重填后回到 draft） |
| submitted → effective | 签署日期填写后生效 |
| effective → archived | 到期或手动归档 |
| draft / submitted → void | 作废；void 不可逆 |

**注意：** `submitted` 状态下 ContractLine 锁定；`void` 不可逆。

### UserRole 用户角色（标签数组）

| 角色 | 权限说明 |
|---|---|
| "admin" | 全部 |
| "buyer" | 主数据 + 定价 + 合同创建 |
| "reviewer" | 合同审核（submitted → effective / rejected） |
| "viewer" | 只读 |

---

## 9. 业务不变量（Invariants）

实现层必须强制保证，禁止在 UI 层"软校验"。

| # | 不变量 | 违反处理 |
|---|---|---|
| I1 | ContractLine.lineAmount = round(quantity × unitPrice, 2) | 后端写入时重算；前端只读 |
| I2 | Contract.totalAmount = SUM(ContractLine.lineAmount) | 后端写入/删除明细时重算 |
| I3 | 同一 supplierId + materialId 的 Pricing 区间不重叠 | 后端插入前检查，重叠则 409 |
| I4 | 被 Pricing / ContractLine 引用的 Supplier / Category / Material 不可删除 | 删除接口返回 409 |
| I5 | Contract.contractNo 匹配正则 `^(NDA|PO)-\d{4}-\d{6}$` | 后端生成，禁止前端自定义 |
| I6 | 金额一律字符串或整数分，禁止浮点累加 | 工程约束（见 AGENTS.md） |
| I7 | 单价 4 位小数、金额 2 位、数量 3 位 | DB 用 numeric(p, s) |
| I8 | 合同进入 submitted 后明细行不可增删改 | repo 层拦截 |

---

## 10. 明确不做（Out of Scope）

> 这些不是"还没实现"，是**刻意不做**。后续若要加，必须重新评审。

- 合同富文本编辑器（只存结构化明细 + 模板导出 HTML）
- 品类级联停用（停用品类不会级联停用物料）
- 角色权限矩阵（User 只有标签，权限硬编码）
- 工作流引擎（合同审核只是状态迁移，无多级审批节点）
- 预算模块（不做预算占用/剩余额度校验）
- ERP 对接（无外部系统集成）
- 多币种（金额默认人民币，无汇率）

---

## 11. 仍需确认的 3 个问题

以下 3 点在建模时做了默认假设，上线前需要你拍板：

1. **合同状态机是否需要 `rejected` 分支？** 目前模型是 draft → submitted → effective / rejected / void。如果业务上审核只有"通过/退回"两级，`rejected → draft` 是否合理？还是退回后直接保留 `submitted` 状态？
2. **定价重叠区间的定义**：我写的是 `[effectiveFrom, effectiveTo)` 左闭右开。如果你希望两个定价在同一天可以切换（即 A 的结束日 = B 的开始日视为不重叠），当前实现就是这样；请确认。
3. **合同号年份取自哪里？** 我默认从 `signDate` 取，若无 `signDate` 则取创建时的系统年份。是否需要强制要求必须有 `signDate` 才能生成合同号？

---

> 版本：v1 · 2026-11-30 · S00 输出
