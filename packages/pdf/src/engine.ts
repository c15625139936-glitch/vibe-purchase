// src/engine.ts · 轻量 Mustache 风格模板引擎（纯函数，无依赖）
// 支持：{{var}} · {{{var}}} · {{#each arr}} ... {{/each}} · {{#if cond}} ... {{else}} ... {{/if}}

// ─── HTML 转义 ───────────────────────────────────────────────
const ESC_MAP: Record<string, string> = {
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
};
export function escapeHtml(str: string): string {
  return str.replace(/[&<>"']/g, (c) => ESC_MAP[c] ?? c);
}

// ─── 类型 ────────────────────────────────────────────────────
type Token =
  | { t: "text"; v: string }
  | { t: "var"; path: string; escape: boolean }
  | { t: "eachOpen"; path: string }
  | { t: "eachClose" }
  | { t: "ifOpen"; expr: string }
  | { t: "else" }
  | { t: "ifClose" };

// ─── Tokenizer ───────────────────────────────────────────────
const TOKEN_RE =
  /\{\{\{([^}]+)\}\}\}|\{\{([#/]?[^}]+?)\}\}/g;
// 所有 {{...}} / {{{...}}} 一次匹配，后面按内容分类型
function parseToken(raw2: string | undefined, raw3: string | undefined): Token {
  if (raw3 !== undefined) return { t: "var", path: raw3.trim(), escape: false };
  if (raw2 === undefined) return { t: "text", v: "" };
  const s = raw2.trim();
  if (s.startsWith("#")) {
    const rest = s.slice(1).trim();
    if (rest.startsWith("each")) return { t: "eachOpen", path: rest.slice(5).trim() };
    if (rest.startsWith("if")) return { t: "ifOpen", expr: rest.slice(3).trim() };
    return { t: "text", v: "{{" + raw2 + "}}" };
  }
  if (s === "/each") return { t: "eachClose" };
  if (s === "/if") return { t: "ifClose" };
  if (s === "else") return { t: "else" };
  return { t: "var", path: s, escape: true };
}

function tokenize(src: string): Token[] {
  const tokens: Token[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  TOKEN_RE.lastIndex = 0;
  while ((m = TOKEN_RE.exec(src)) !== null) {
    if (m.index > last) tokens.push({ t: "text", v: src.slice(last, m.index) });
    // 第一个分组是 {{{}}}，第二个是 {{}}
    const tk = parseToken(m[2], m[1]);
    if (tk.t === "text" && tk.v === "") {
      // {{{ }}} 情况：m[2] 可能匹配 "{{{a}}}" 里的 "{a}" —— 这里简化处理
      // 但 parseToken 已优先检查 raw3
    }
    tokens.push(tk);
    last = TOKEN_RE.lastIndex;
  }
  if (last < src.length) tokens.push({ t: "text", v: src.slice(last) });
  return tokens;
}

// ─── 路径求值 ────────────────────────────────────────────────
function getPath(data: unknown, path: string): unknown {
  if (!path) return undefined;
  const parts = path.split(".");
  let cur: any = data;
  for (const p of parts) {
    if (cur == null) return undefined;
    if (p === "this") continue;
    cur = cur[p];
  }
  return cur;
}

function isTruthy(v: unknown): boolean {
  if (v === null || v === undefined) return false;
  if (typeof v === "boolean") return v;
  if (typeof v === "number") return v !== 0;
  if (typeof v === "string") return v.length > 0;
  if (Array.isArray(v)) return v.length > 0;
  return true;
}

// ─── 递归渲染 ────────────────────────────────────────────────
function renderTokens(tokens: Token[], data: unknown): string {
  let out = "";
  let i = 0;
  while (i < tokens.length) {
    const tk = tokens[i];
    if (!tk) break;
    if (tk.t === "text") { out += tk.v; i++; continue; }
    if (tk.t === "var") {
      const v = getPath(data, tk.path);
      const s = v == null ? "" : String(v);
      out += tk.escape ? escapeHtml(s) : s;
      i++;
      continue;
    }
    if (tk.t === "eachOpen") {
      // 找匹配 {{/each}}，支持嵌套
      let depth = 1; let j = i + 1;
      while (j < tokens.length && depth > 0) {
        const tj = tokens[j];
        if (!tj) break;
        if (tj.t === "eachOpen") depth++;
        else if (tj.t === "eachClose") depth--;
        if (depth > 0) j++;
      }
      const block = tokens.slice(i + 1, j);
      const arr = getPath(data, tk.path);
      if (Array.isArray(arr)) {
        for (let idx = 0; idx < arr.length; idx++) {
          const item = arr[idx];
          // each 内部：item 字段平铺到根 + 父级 data 兜底 + this/元数据
          const ctx = {
            ...(typeof item === "object" && item !== null ? item as Record<string, unknown> : {}),
            ...((data as Record<string, unknown> | null | undefined) ?? {}),
            this: item,
            "@index": idx,
            "@first": idx === 0,
            "@last": idx === arr.length - 1,
          };
          out += renderTokens(block, ctx);
        }
      }
      i = j + 1;
      continue;
    }
    if (tk.t === "ifOpen") {
      let depth = 1; let j = i + 1; let elseIdx = -1;
      while (j < tokens.length && depth > 0) {
        const tj = tokens[j];
        if (!tj) break;
        if (tj.t === "ifOpen") depth++;
        else if (tj.t === "ifClose") depth--;
        if (depth === 1 && tj.t === "else" && elseIdx < 0) elseIdx = j;
        if (depth > 0) j++;
      }
      const cond = getPath(data, tk.expr);
      const thenBlock = tokens.slice(i + 1, elseIdx >= 0 ? elseIdx : j);
      const elseBlock = elseIdx >= 0 ? tokens.slice(elseIdx + 1, j) : null;
      if (isTruthy(cond)) out += renderTokens(thenBlock, data);
      else if (elseBlock) out += renderTokens(elseBlock, data);
      i = j + 1;
      continue;
    }
    i++;
  }
  return out;
}

// ─── 公开 API ────────────────────────────────────────────────
export function renderTemplate(template: string, data: unknown): string {
  const tokens = tokenize(template);
  return renderTokens(tokens, data);
}
