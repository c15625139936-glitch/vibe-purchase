// src/DataTable.tsx · 极简表格组件（不引 antd；列定义 + 空态 + loading + rowKey）
import type { ReactNode, CSSProperties } from "react";

export interface IDataTableColumn<T> {
  /** 列标题 */
  title: ReactNode;
  /** 取 dataIndex 字段渲染；也可传 render 自定义 */
  dataIndex?: keyof T;
  render?: (value: unknown, row: T, index: number) => ReactNode;
  width?: number | string;
  align?: "left" | "center" | "right";
}

export interface IDataTableProps<T extends Record<string, unknown>> {
  columns: IDataTableColumn<T>[];
  dataSource: T[];
  /** 行唯一 id 字段名或取值函数 */
  rowKey: keyof T | ((row: T) => string);
  loading?: boolean;
  emptyText?: ReactNode;
  style?: CSSProperties;
  className?: string;
}

export function DataTable<T extends Record<string, unknown>>({
  columns, dataSource, rowKey, loading = false, emptyText = "暂无数据", style, className,
}: IDataTableProps<T>) {
  const getRowKey = (row: T, i: number): string => {
    if (typeof rowKey === "function") return rowKey(row);
    const v = row[rowKey];
    return v === undefined || v === null ? String(i) : String(v);
  };

  if (loading) {
    return (
      <div className={className} style={{ ...style, textAlign: "center", padding: 32, color: "rgba(0,0,0,0.45)" }}>
        加载中…
      </div>
    );
  }

  if (dataSource.length === 0) {
    return (
      <div className={className} style={{ ...style, textAlign: "center", padding: 32, color: "rgba(0,0,0,0.45)" }}>
        {emptyText}
      </div>
    );
  }

  return (
    <table className={className} style={{ width: "100%", borderCollapse: "collapse", fontSize: 14, ...style }}>
      <thead>
        <tr style={{ background: "#fafafa", borderBottom: "1px solid #f0f0f0" }}>
          {columns.map((col, ci) => (
            <th key={ci} style={{
              padding: "8px 12px", fontWeight: 600, textAlign: col.align ?? "left",
              width: col.width, whiteSpace: "nowrap",
            }}>
              {col.title}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {dataSource.map((row, ri) => (
          <tr key={getRowKey(row, ri)} style={{ borderBottom: "1px solid #f0f0f0" }}>
            {columns.map((col, ci) => {
              const val = col.dataIndex ? row[col.dataIndex] : undefined;
              const content = col.render ? col.render(val, row, ri) : val as ReactNode;
              return (
                <td key={ci} style={{ padding: "8px 12px", textAlign: col.align ?? "left", verticalAlign: "middle" }}>
                  {content as ReactNode}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
