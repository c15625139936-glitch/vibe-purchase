// src/NameComponents.tsx · SupplierName / MaterialName：短名称 + 详情 tooltip（组件纯 props 驱动）
import { useState } from "react";
import { StatusTag } from "@vibe-purchase/components";

export interface ISupplierNameProps {
  name: string;
  supplierCode?: string;
  creditCode?: string;
  grade?: string;
  status?: string;
  size?: "sm" | "md";
}

export function SupplierName({ name, supplierCode, creditCode, grade, status, size = "md" }: ISupplierNameProps) {
  const [showTip, setShowTip] = useState(false);
  const fontSize = size === "sm" ? 12 : 14;
  const lineHeight = size === "sm" ? "18px" : "22px";
  const topBadge = grade ? (
    <span style={{ marginLeft: 6, padding: "0 6px", fontSize, background: "#f0f5ff", color: "#1677ff", borderRadius: 10 }}>
      G{grade}
    </span>
  ) : null;

  return (
    <span
      onMouseEnter={() => setShowTip(true)}
      onMouseLeave={() => setShowTip(false)}
      style={{ position: "relative", display: "inline-block", fontSize, lineHeight, cursor: "default" }}
    >
      {name}
      {topBadge}
      {showTip && (
        <div style={{
          position: "absolute", left: 0, top: "100%", marginTop: 4, zIndex: 100,
          padding: 8, background: "rgba(0,0,0,0.75)", color: "#fff", borderRadius: 4,
          fontSize: 12, lineHeight: 1.6, minWidth: 180, boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
        }}>
          {supplierCode && <div><b>编码：</b>{supplierCode}</div>}
          {creditCode && <div><b>统一社会信用代码：</b>{creditCode}</div>}
          {grade && <div><b>等级：</b>{grade}</div>}
          {status && <div><b>状态：</b><StatusTag value={status} labels={{
            active: { label: "启用", color: "#52c41a" },
            draft: { label: "草稿" },
          } as any} /></div>}
        </div>
      )}
    </span>
  );
}

export interface IMaterialNameProps {
  name: string;
  materialCode?: string;
  spec?: string;
  unit?: string;
  status?: string;
  size?: "sm" | "md";
}

export function MaterialName({ name, materialCode, spec, unit, status, size = "md" }: IMaterialNameProps) {
  const [showTip, setShowTip] = useState(false);
  const fontSize = size === "sm" ? 12 : 14;
  const lineHeight = size === "sm" ? "18px" : "22px";
  const unitBadge = unit ? (
    <span style={{ marginLeft: 6, padding: "0 6px", fontSize, background: "#fafafa", color: "#666", borderRadius: 4 }}>
      {unit}
    </span>
  ) : null;

  return (
    <span
      onMouseEnter={() => setShowTip(true)}
      onMouseLeave={() => setShowTip(false)}
      style={{ position: "relative", display: "inline-block", fontSize, lineHeight, cursor: "default" }}
    >
      {name}
      {unitBadge}
      {showTip && (
        <div style={{
          position: "absolute", left: 0, top: "100%", marginTop: 4, zIndex: 100,
          padding: 8, background: "rgba(0,0,0,0.75)", color: "#fff", borderRadius: 4,
          fontSize: 12, lineHeight: 1.6, minWidth: 180, boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
        }}>
          {materialCode && <div><b>编码：</b>{materialCode}</div>}
          {spec && <div><b>规格：</b>{spec}</div>}
          {unit && <div><b>单位：</b>{unit}</div>}
          {status && <div><b>状态：</b>{status}</div>}
        </div>
      )}
    </span>
  );
}
