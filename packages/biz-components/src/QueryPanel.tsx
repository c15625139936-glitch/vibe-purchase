// src/QueryPanel.tsx · SupplierQueryPanel / MaterialQueryPanel（筛选表单壳子）
import { useMemo, useState } from "react";

export interface IQueryFieldDef {
  key: string;
  label: string;
  placeholder?: string;
  type?: "text" | "select";
  options?: { label: string; value: string }[];
}

export interface IQueryPanelProps {
  title?: string;
  fields: IQueryFieldDef[];
  /** 初始值 */
  initialValues?: Record<string, string>;
  /** 查询回调：values 只包含非空字段 */
  onSearch?: (values: Record<string, string>) => void;
  /** 重置回调 */
  onReset?: () => void;
}

export function QueryPanel({ title = "筛选", fields, initialValues, onSearch, onReset }: IQueryPanelProps) {
  const [values, setValues] = useState<Record<string, string>>(initialValues ?? {});

  const filtered = useMemo(() => {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(values)) {
      if (v && v.trim()) out[k] = v.trim();
    }
    return out;
  }, [values]);

  const handleChange = (key: string, v: string) => setValues((prev) => ({ ...prev, [key]: v }));
  const handleSearch = () => onSearch?.(filtered);
  const handleReset = () => {
    setValues(initialValues ?? {});
    onReset?.();
  };

  return (
    <div style={{
      padding: 16, background: "#fff", borderRadius: 8, border: "1px solid #f0f0f0", marginBottom: 16,
    }}>
      <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12 }}>{title}</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "flex-end" }}>
        {fields.map((f) => (
          <div key={f.key} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <label style={{ fontSize: 12, color: "#666" }}>{f.label}</label>
            {f.type === "select" && f.options ? (
              <select
                value={values[f.key] ?? ""}
                onChange={(e) => handleChange(f.key, e.target.value)}
                style={{ padding: "4px 8px", border: "1px solid #d9d9d9", borderRadius: 6, minWidth: 180 }}
              >
                <option value="">{f.placeholder ?? "全部"}</option>
                {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            ) : (
              <input
                value={values[f.key] ?? ""}
                onChange={(e) => handleChange(f.key, e.target.value)}
                placeholder={f.placeholder}
                style={{ padding: "4px 8px", border: "1px solid #d9d9d9", borderRadius: 6, minWidth: 180 }}
              />
            )}
          </div>
        ))}
        <div style={{ display: "flex", gap: 8, marginLeft: "auto" }}>
          <button onClick={handleSearch} style={{ padding: "4px 16px", background: "#1677ff", color: "#fff", border: 0, borderRadius: 6, cursor: "pointer" }}>查询</button>
          <button onClick={handleReset} style={{ padding: "4px 16px", background: "#fff", border: "1px solid #d9d9d9", borderRadius: 6, cursor: "pointer" }}>重置</button>
        </div>
      </div>
    </div>
  );
}

// ─── 业务侧预制 ───
export function SupplierQueryPanel(props: Omit<IQueryPanelProps, "fields">) {
  return <QueryPanel {...props} title="供应商筛选" fields={[
    { key: "supplierCode", label: "供应商编码", placeholder: "SUP..." },
    { key: "name", label: "名称" },
    { key: "grade", label: "等级", type: "select", options: [
      { label: "A 级", value: "A" }, { label: "B 级", value: "B" }, { label: "C 级", value: "C" },
    ] },
    { key: "status", label: "状态", type: "select", options: [
      { label: "启用", value: "active" }, { label: "草稿", value: "draft" }, { label: "停用", value: "disabled" },
    ] },
  ]} />;
}

export function MaterialQueryPanel(props: Omit<IQueryPanelProps, "fields">) {
  return <QueryPanel {...props} title="物料筛选" fields={[
    { key: "materialCode", label: "物料编码", placeholder: "MAT..." },
    { key: "name", label: "名称" },
    { key: "category", label: "分类" },
    { key: "status", label: "状态", type: "select", options: [
      { label: "启用", value: "active" }, { label: "草稿", value: "draft" }, { label: "停用", value: "disabled" },
    ] },
  ]} />;
}
