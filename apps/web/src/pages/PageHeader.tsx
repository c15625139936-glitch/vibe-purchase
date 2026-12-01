// src/pages/PageHeader.tsx · 统一页头（标题 + 操作按钮槽）
import type { ReactNode } from "react";

export interface IPageHeaderProps {
  title: string;
  subtitle?: string;
  extra?: ReactNode;
}

export function PageHeader({ title, subtitle, extra }: IPageHeaderProps) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
      <div>
        <h2 style={{ margin: 0, fontSize: 20 }}>{title}</h2>
        {subtitle && <div style={{ color: "#999", marginTop: 4, fontSize: 13 }}>{subtitle}</div>}
      </div>
      <div>{extra}</div>
    </div>
  );
}
