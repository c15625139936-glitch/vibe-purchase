// src/tokens.ts · 设计变量常量（不引全局 CSS，组件 inline 用）
export const TOKENS_CSS = {
  color: {
    primary: "#1677ff",
    success: "#52c41a",
    warning: "#faad14",
    error: "#ff4d4f",
    neutral: "#8c8c8c",
    text: {
      primary: "rgba(0,0,0,0.88)",
      secondary: "rgba(0,0,0,0.65)",
      tertiary: "rgba(0,0,0,0.45)",
    },
    bg: {
      page: "#f5f5f5",
      container: "#ffffff",
      subtle: "#fafafa",
    },
    border: "#d9d9d9",
  },
  radius: {
    sm: "2px",
    md: "4px",
    lg: "6px",
  },
  spacing: {
    xs: "4px",
    sm: "8px",
    md: "12px",
    lg: "16px",
    xl: "24px",
  },
  font: {
    family: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    size: {
      xs: "12px",
      sm: "13px",
      md: "14px",
      lg: "16px",
      xl: "20px",
    },
  },
} as const;

export type TTokens = typeof TOKENS_CSS;
