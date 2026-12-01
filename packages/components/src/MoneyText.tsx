// src/MoneyText.tsx · 金额展示组件（不引 antd）
import type { ReactNode } from "react";

export interface IMoneyTextProps {
  /** 金额（number 或 string） */
  value: number | string | null | undefined;
  /** 精度，默认 2；业务场景可传 4 */
  precision?: 2 | 4 | number;
  /** 货币符号，默认 ¥ */
  currency?: string;
  /** 空值展示，默认 "-" */
  fallback?: ReactNode;
  /** 是否红色负数 */
  negativeRed?: boolean;
}

export function MoneyText({
  value, precision = 2, currency = "¥", fallback = "-", negativeRed = true,
}: IMoneyTextProps) {
  if (value === null || value === undefined || value === "") return <>{fallback}</>;
  const num = typeof value === "string" ? Number(value) : value;
  if (Number.isNaN(num)) return <>{fallback}</>;

  const absFixed = num.toFixed(precision);
  const [intPart, decPart] = absFixed.split(".");
  const withComma = intPart!.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const text = decPart ? `${withComma}.${decPart}` : withComma;

  const isNeg = num < 0;
  const display = `${currency}${text}`;

  if (negativeRed && isNeg) {
    return <span style={{ color: "#ff4d4f", fontVariantNumeric: "tabular-nums" }}>-{display.replace(/^-/, "")}</span>;
  }
  return <span style={{ fontVariantNumeric: "tabular-nums" }}>{isNeg ? `-${currency}${text.replace(/^-/, "")}` : display}</span>;
}
