// keys.ts · 稳定的 QueryCache key 生成
// 约定：list/{resource}/{params}   detail/{resource}/{id}
// params 使用 URLSearchParams 排序后串起来，保证同参同 key

function stableParamsString(params?: Record<string, unknown>): string {
  if (!params) return "{}";
  const parts: string[] = [];
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === "") continue;
    parts.push(`${k}=${encodeURIComponent(String(v))}`);
  }
  parts.sort();
  return `{${parts.join("&")}}`;
}

export const keys = {
  listPrefix(resource: string): string {
    return `list/${resource}`;
  },
  /** 完整 list key：list/{resource}/{stableParams} */
  list(resource: string, params?: Record<string, unknown>): string {
    return `list/${resource}/${stableParamsString(params)}`;
  },
  detailPrefix(resource: string): string {
    return `detail/${resource}/`;
  },
  /** 完整 detail key：detail/{resource}/{id} */
  detail(resource: string, id: string): string {
    return `detail/${resource}/${id}`;
  },
};
