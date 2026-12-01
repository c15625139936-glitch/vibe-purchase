// src/StatusTag.tsx · 状态标签（labels 映射注入，组件本身不写业务枚举）
import type { CSSProperties, ReactNode } from "react";

export interface IStatusTagProps<T = string> {
  value: T;
  /** 枚举值 → label/color 映射；找不到时渲染 fallback */
  labels: Record<string, { label: ReactNode; color?: string }>;
  /** 未命中 value 时展示，默认直接用 String(value) */
  fallback?: ReactNode;
  style?: CSSProperties;
}

export function StatusTag<T extends string>({ value, labels, fallback, style }: IStatusTagProps<T>) {
  const key = String(value);
  const hit = labels[key];
  const display = hit?.label ?? fallback ?? value;
  const bg = hit?.color ?? "#f0f0f0";
  const color = hit?.color ? "#fff" : "rgba(0,0,0,0.65)";

  return (
    <span
      style={{
        display: "inline-block",
        padding: "1px 8px",
        borderRadius: "10px",
        background: bg,
        color,
        fontSize: 12,
        lineHeight: "20px",
        ...style,
      }}
    >
      {display}
    </span>
  );
}
