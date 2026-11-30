// src/dataset.ts · 固定 seed —— 每条都通过 model schema，重复运行一致
// 注：ID 不是真 uuid，只是符合 /[0-9a-f-]+/ 格式；但 store 外键检查只比对字符串相等
// 所以 dataset 里的引用关系必须严格对齐

// 固定 ID
const ID = {
  SUP1: "00000000-0000-4000-8000-000000000001",
  SUP2: "00000000-0000-4000-8000-000000000002",
  CAT1: "00000000-0000-4000-8000-000000000010",
  CAT2: "00000000-0000-4000-8000-000000000011",
  MAT1: "00000000-0000-4000-8000-000000000020",
  MAT2: "00000000-0000-4000-8000-000000000021",
  PRI1: "00000000-0000-4000-8000-000000000030",
  PRI2: "00000000-0000-4000-8000-000000000031",
  CTR1: "00000000-0000-4000-8000-000000000040",
  CTR2: "00000000-0000-4000-8000-000000000041",
  CI1:  "00000000-0000-4000-8000-000000000050",
  CI2:  "00000000-0000-4000-8000-000000000051",
} as const;

// 每条都是 snake_case（store 内部格式）；都带 createdAt/updatedAt；都显式带 id
export const dataset = {
  supplier: [
    {
      id: ID.SUP1, supplier_code: "SUP0001", credit_code: "91110000MA0000000X",
      name: "北京测试供应商", grade: "A", status: "active",
      created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
    },
    {
      id: ID.SUP2, supplier_code: "SUP0002", credit_code: "91310000MA0000000Y",
      name: "上海测试供应商", grade: "B", status: "draft",
      created_at: "2026-01-02T00:00:00Z", updated_at: "2026-01-02T00:00:00Z",
    },
  ],
  material_category: [
    {
      id: ID.CAT1, category_code: "CAT0001", name: "原材料", status: "active",
      created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
    },
    {
      id: ID.CAT2, category_code: "CAT0002", name: "半成品", status: "active",
      created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
    },
  ],
  material: [
    {
      id: ID.MAT1, material_code: "MAT-A001", name: "标准钢材 A", category_id: ID.CAT1,
      spec: "100×100×100", unit: "kg", status: "active",
      created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
    },
    {
      id: ID.MAT2, material_code: "MAT-B002", name: "精密零件 B", category_id: ID.CAT2,
      unit: "pcs", status: "active",
      created_at: "2026-01-02T00:00:00Z", updated_at: "2026-01-02T00:00:00Z",
    },
  ],
  pricing: [
    {
      id: ID.PRI1, supplier_id: ID.SUP1, material_id: ID.MAT1,
      unit_price: "85.5000", effective_from: "2026-01-01",
      created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
    },
    {
      id: ID.PRI2, supplier_id: ID.SUP2, material_id: ID.MAT2,
      unit_price: "120.0000", effective_from: "2026-02-01",
      created_at: "2026-01-02T00:00:00Z", updated_at: "2026-01-02T00:00:00Z",
    },
  ],
  contract: [
    {
      id: ID.CTR1, contract_no: "PO-2026-000001", contract_type: "PO",
      supplier_id: ID.SUP1, title: "2026 Q1 钢材采购合同",
      total_amount: "855000.00", status: "draft",
      created_at: "2026-01-10T00:00:00Z", updated_at: "2026-01-10T00:00:00Z",
    },
    {
      id: ID.CTR2, contract_no: "NDA-2026-000002", contract_type: "NDA",
      supplier_id: ID.SUP2, title: "保密协议",
      total_amount: "0.00", status: "submitted",
      created_at: "2026-01-15T00:00:00Z", updated_at: "2026-01-15T00:00:00Z",
    },
  ],
  contract_item: [
    {
      id: ID.CI1, contract_id: ID.CTR1, line_no: 1, material_id: ID.MAT1,
      quantity: "1000.000", unit_price: "85.5000", amount: "85500.00",
      created_at: "2026-01-10T00:00:00Z", updated_at: "2026-01-10T00:00:00Z",
    },
    {
      id: ID.CI2, contract_id: ID.CTR1, line_no: 2, material_id: ID.MAT2,
      quantity: "500", unit_price: "120.0000", amount: "60000.00",
      created_at: "2026-01-10T00:00:00Z", updated_at: "2026-01-10T00:00:00Z",
    },
  ],
};

// tableName 顺序（外键拓扑）—— 先插入父表再插入子表
export const DATASET_ORDER = [
  "supplier", "material_category", "material",
  "pricing", "contract", "contract_item",
] as const;

/** 清空 store 后按拓扑顺序灌入固定 seed */
export function seedDataset(store: {
  clear(): void;
  insert(table: string, row: Record<string, unknown>): unknown;
}): void {
  store.clear();
  for (const table of DATASET_ORDER) {
    const rows = (dataset as Record<string, unknown[]>)[table] ?? [];
    for (const row of rows) {
      store.insert(table, row as Record<string, unknown>);
    }
  }
}
