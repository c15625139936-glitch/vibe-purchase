// case-utils.ts · 驼峰 ↔ 下划线互转（不依赖 utils 包的情况也能用）
export function camelToSnake(input: string): string {
  return input.replace(/([A-Z])/g, "_$1").toLowerCase().replace(/^_/, "");
}

export function snakeToCamel(input: string): string {
  return input.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());
}
