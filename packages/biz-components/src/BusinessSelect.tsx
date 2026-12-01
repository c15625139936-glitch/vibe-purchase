// src/BusinessSelect.tsx · 对象数组受控 Select（通用 Select 基类，四个业务 Select 复用）
import { useEffect, useMemo, useState } from "react";

export interface IBusinessSelectProps<T extends Record<string, unknown>> {
  /** 数据源：对象数组 */
  options: T[];
  /** value 字段（默认 id） */
  valueKey?: keyof T;
  /** label 字段名 或 label 函数 */
  labelKey?: keyof T | ((row: T) => string);
  /** 当前值：可以是单个 id，也可以是完整对象 */
  value?: string | T | null;
  /** 多值模式 */
  multiple?: boolean;
  /** placeholder */
  placeholder?: string;
  /** 变更回调 */
  onChange?: (value: string | string[] | T | T[] | null) => void;
  /** 加载中 */
  loading?: boolean;
  /** 是否禁用 */
  disabled?: boolean;
  /** 查询过滤回调（受控搜索用） */
  searchValue?: string;
  /** renderOption 自定义展示 */
  renderOption?: (row: T) => React.ReactNode;
}

function getLabel<T extends Record<string, unknown>>(row: T, key: keyof T | ((row: T) => string) | undefined): string {
  if (typeof key === "function") return key(row);
  if (key && typeof row[key] === "string") return row[key] as string;
  // fallback：常见业务字段
  const names = ["name", "supplierCode", "materialCode", "title", "categoryCode", "supplier_code", "material_code", "category_code"];
  for (const n of names) if (typeof (row as Record<string, unknown>)[n] === "string") return (row as Record<string, unknown>)[n] as string;
  return String(row.id ?? row.value ?? "");
}

function getValue<T extends Record<string, unknown>>(row: T, key: keyof T | undefined): string {
  if (key && row[key] !== undefined && row[key] !== null) return String(row[key]);
  return String(row.id ?? "");
}

export function BusinessSelect<T extends Record<string, unknown>>(props: IBusinessSelectProps<T>) {
  const {
    options, valueKey = "id", labelKey, value, multiple = false, placeholder = "请选择",
    onChange, loading = false, disabled = false, searchValue,
  } = props;

  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState(searchValue ?? "");

  useEffect(() => { setSearch(searchValue ?? ""); }, [searchValue]);

  // 过滤
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => {
      const label = getLabel(o, labelKey).toLowerCase();
      return label.includes(q);
    });
  }, [options, search, labelKey]);

  const getSelectedId = (v: IBusinessSelectProps<T>["value"]): string | null => {
    if (!v) return null;
    if (typeof v === "string") return v;
    return getValue(v as T, valueKey);
  };

  const selectedId = multiple ? null : getSelectedId(value);
  const selectedRow = selectedId ? options.find((o) => getValue(o, valueKey) === selectedId) ?? null : null;
  const display = selectedRow ? getLabel(selectedRow, labelKey) : placeholder;

  const handlePick = (row: T) => {
    const id = getValue(row, valueKey);
    if (multiple) {
      // 简化：BusinessSelect 默认单选，多选场景由外层组合
      onChange?.([id]);
    } else {
      onChange?.(id);
    }
    setOpen(false);
  };

  return (
    <div style={{ position: "relative", display: "inline-block", minWidth: 200 }}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setOpen((v) => !v)}
        style={{
          width: "100%", padding: "4px 11px", textAlign: "left",
          border: "1px solid #d9d9d9", borderRadius: 6, background: "#fff",
          cursor: disabled ? "not-allowed" : "pointer", minHeight: 32,
          display: "flex", alignItems: "center", gap: 8,
        }}
      >
        <span style={{ flex: 1, color: selectedRow ? "inherit" : "#bfbfbf" }}>
          {loading ? "加载中…" : display}
        </span>
        <span style={{ color: "#999", fontSize: 10 }}>▾</span>
      </button>

      {open && (
        <div style={{
          position: "absolute", zIndex: 1000, width: "100%",
          marginTop: 2, background: "#fff", border: "1px solid #d9d9d9",
          borderRadius: 6, boxShadow: "0 4px 12px rgba(0,0,0,0.08)", maxHeight: 240, overflow: "auto",
        }}>
          <div style={{ padding: 6, borderBottom: "1px solid #f0f0f0" }}>
            <input
              autoFocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索…"
              style={{ width: "100%", padding: "4px 8px", border: "1px solid #f0f0f0", borderRadius: 4, boxSizing: "border-box" }}
            />
          </div>
          {filtered.length === 0 ? (
            <div style={{ padding: "12px", textAlign: "center", color: "#999" }}>
              {loading ? "加载中…" : "无选项"}
            </div>
          ) : (
            filtered.map((row, i) => {
              const id = getValue(row, valueKey);
              const isSel = id === selectedId;
              return (
                <div
                  key={id + i}
                  onClick={() => handlePick(row)}
                  style={{
                    padding: "6px 12px", cursor: "pointer",
                    background: isSel ? "#e6f4ff" : "transparent",
                    color: isSel ? "#1677ff" : "inherit",
                  }}
                  onMouseEnter={(e) => { if (!isSel) (e.currentTarget as HTMLDivElement).style.background = "#f5f5f5"; }}
                  onMouseLeave={(e) => { if (!isSel) (e.currentTarget as HTMLDivElement).style.background = "transparent"; }}
                >
                  {props.renderOption ? props.renderOption(row) : getLabel(row, labelKey)}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
