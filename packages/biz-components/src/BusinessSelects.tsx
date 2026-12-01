// src/BusinessSelects.tsx · 四个业务 Select（SupplierSelect / MaterialSelect / MaterialCategorySelect / PricingSelect）
// 复用 BusinessSelect 基类，注入正确的 labelKey 和 valueKey
import { BusinessSelect, type IBusinessSelectProps } from "./BusinessSelect.js";

// Supplier：id + supplierCode/name
export function SupplierSelect(props: Omit<IBusinessSelectProps<any>, "labelKey" | "valueKey"> & {
  /** 显示什么：code-name / name / code */
  display?: "code-name" | "name" | "code";
}) {
  const labelKey = props.display === "name"
    ? "name" as const
    : props.display === "code"
      ? "supplierCode" as const
      : (row: Record<string, unknown>) => `${row.supplierCode ?? ""} · ${row.name ?? ""}`;
  return <BusinessSelect {...props} valueKey="id" labelKey={labelKey} />;
}

// Material：id + materialCode/name
export function MaterialSelect(props: Omit<IBusinessSelectProps<any>, "labelKey" | "valueKey"> & {
  display?: "code-name" | "name" | "code";
}) {
  const labelKey = props.display === "name"
    ? "name" as const
    : props.display === "code"
      ? "materialCode" as const
      : (row: Record<string, unknown>) => `${row.materialCode ?? ""} · ${row.name ?? ""}`;
  return <BusinessSelect {...props} valueKey="id" labelKey={labelKey} />;
}

// MaterialCategory：id + categoryCode/name
export function MaterialCategorySelect(props: Omit<IBusinessSelectProps<any>, "labelKey" | "valueKey">) {
  return <BusinessSelect {...props} valueKey="id" labelKey={(row: Record<string, unknown>) => `${row.categoryCode ?? ""} · ${row.name ?? ""}`} />;
}

// Pricing：supplier + material + effective_from
export function PricingSelect(props: Omit<IBusinessSelectProps<any>, "labelKey" | "valueKey">) {
  return <BusinessSelect
    {...props}
    valueKey="id"
    labelKey={(row: Record<string, unknown>) => `${row.supplierId ?? ""} / ${row.materialId ?? ""} @ ${row.unitPrice ?? ""}`}
  />;
}
