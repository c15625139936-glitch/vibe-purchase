// utils · 零内部依赖。禁止 import @vibe-purchase/types（约定）。

/** 分页上限 */
export const MAX_PAGE_SIZE = 500;

// ────────────── 内部：纯字符串解析金额 → { sign, intPart, fracPart } ──────────────
function parseAmount(amount: string): { sign: 1 | -1; intPart: string; fracPart: string } {
  if (!/^-?\d+(\.\d+)?$/.test(amount.trim())) {
    throw new Error(`Invalid amount: "${amount}"`);
  }
  const trimmed = amount.trim();
  const sign: 1 | -1 = trimmed.startsWith("-") ? -1 : 1;
  const absStr = sign === -1 ? trimmed.slice(1) : trimmed;
  const parts = absStr.split(".");
  const intPart = parts[0] ?? "";
  const fracPart = parts[1] ?? "";
  return { sign, intPart, fracPart };
}

// 把整数部分 + 小数位（指定 scale）拼成字符串金额
function reconstruct(
  sign: 1 | -1,
  intPart: string,
  fracPart: string,
  scale: number,
): string {
  // 保证 fracPart 长度恰好为 scale
  const padded = fracPart.length >= scale
    ? fracPart.slice(0, scale)
    : fracPart.padEnd(scale, "0");
  const intStr = intPart || "0";
  const body = scale > 0 ? `${intStr}.${padded}` : intStr;
  return sign === -1 && body !== "0" ? `-${body}` : body;
}

// 把 amount 四舍五入到 scale 位小数（HALF_UP），返回 { sign, intPart, fracPart(舍入后恰好 scale 位) }
function roundTo(amount: string, scale: number): { sign: 1 | -1; intPart: string; fracPart: string } {
  const { sign, intPart, fracPart } = parseAmount(amount);
  // 处理负数的 HALF_UP 舍入 → 按绝对值舍入后再加回负号
  const absResult = roundAbs(intPart, fracPart, scale);
  return { sign, ...absResult };
}

function roundAbs(intPart: string, fracPart: string, scale: number): { intPart: string; fracPart: string } {
  // 零填充到 scale+1 位，最后一位是舍入判断
  const padded = fracPart.padEnd(scale + 1, "0");
  const keep = padded.slice(0, scale);
  const nextDigit = parseInt(padded[scale]!, 10);
  if (nextDigit < 5) {
    return { intPart, fracPart: keep };
  }
  // HALF_UP：进位
  const carry = addOne(keep);
  if (carry === null) {
    // fracPart 全 9，需要整数部分 +1
    return { intPart: addIntOne(intPart), fracPart: "0".repeat(scale) };
  }
  // 进位后 fracPart 可能溢出（全部是 9）
  if (carry.length > scale) {
    return { intPart: addIntOne(intPart), fracPart: "0".repeat(scale) };
  }
  return { intPart, fracPart: carry.padStart(scale, "0") };
}

// 小数位 +1（仅处理 "9...9" → "10...0" 之外的情况）
function addOne(s: string): string | null {
  if (/^9+$/.test(s)) return null;
  let carry = 1;
  const out: string[] = [];
  for (let i = s.length - 1; i >= 0; i--) {
    const d = parseInt(s[i]!, 10) + carry;
    if (d === 10) { out.unshift("0"); carry = 1; }
    else { out.unshift(String(d)); carry = 0; }
  }
  if (carry) out.unshift("1");
  return out.join("");
}

// 整数部分 +1（大整数）
function addIntOne(intPart: string): string {
  if (/^9+$/.test(intPart)) return "1" + "0".repeat(intPart.length);
  let carry = 1;
  const out: string[] = [];
  for (let i = intPart.length - 1; i >= 0; i--) {
    const d = parseInt(intPart[i]!, 10) + carry;
    if (d === 10) { out.unshift("0"); carry = 1; }
    else { out.unshift(String(d)); carry = 0; }
  }
  if (carry) out.unshift("1");
  return out.join("");
}

// ────────────── 金额函数 ──────────────

/** 字符串金额 → 整数分（HALF_UP 舍入到 2 位） */
export function toCents(amount: string): number {
  const rounded = roundTo(amount, 2);
  const absCents = BigInt(rounded.intPart) * 100n + BigInt(rounded.fracPart);
  return Number(absCents) * rounded.sign;
}

/** 数量 × 单价 → 金额。precision 为输出小数位，默认 2。先乘后 HALF_UP 舍入。 */
export function multiplyAmount(
  quantity: string,
  unitPrice: string,
  precision = 2,
): string {
  // 先分别舍入到合理精度（quantity 默认 3 位，unitPrice 默认 4 位）
  const q = roundTo(quantity, 3);
  const p = roundTo(unitPrice, 4);
  // 转整数：q * 1000, p * 10000 → 相乘 / 10^(3+4) = / 1e7
  const qCents = BigInt(q.intPart + q.fracPart.padEnd(3, "0")) * BigInt(q.sign);
  const pCents = BigInt(p.intPart + p.fracPart.padEnd(4, "0")) * BigInt(p.sign);
  const product = qCents * pCents;
  // 舍入到 precision 位：先放大 10^precision，除以 10^7，再 HALF_UP
  const SCALE = BigInt(10 ** (7 - precision));
  const RATIO = BigInt(10 ** 7);
  // HALF_UP：(product + SCALE/2) / SCALE 当 product > 0；否则 (product - SCALE/2) / SCALE
  const half = SCALE / 2n;
  let roundedAbs: bigint;
  let sign: 1 | -1 = 1;
  if (product >= 0) {
    roundedAbs = (product + half) / SCALE;
  } else {
    sign = -1;
    roundedAbs = (-product + half) / SCALE;
  }
  // roundedAbs 是 precision 位小数的"放大整数"；还原：intPart + "." + fracPart
  const intPart = roundedAbs / BigInt(10 ** precision);
  const fracPart = roundedAbs - intPart * BigInt(10 ** precision);
  const fracStr = fracPart.toString().padStart(precision, "0");
  const intStr = intPart.toString();
  const body = precision > 0 ? `${intStr}.${fracStr}` : intStr;
  return sign === -1 && body !== "0" ? `-${body}` : body;
}

/** 逐行取分累加，返回金额字符串 */
export function sumAmounts(amounts: string[]): string {
  let totalCents = 0n;
  for (const a of amounts) {
    const { sign, intPart, fracPart } = roundTo(a, 2);
    const absCents = BigInt(intPart) * 100n + BigInt(fracPart);
    totalCents += BigInt(sign) * absCents;
  }
  const sign: 1 | -1 = totalCents < 0 ? -1 : 1;
  const abs = totalCents < 0 ? -totalCents : totalCents;
  const intPart = abs / 100n;
  const fracPart = abs - intPart * 100n;
  const intStr = intPart.toString();
  const fracStr = fracPart.toString().padStart(2, "0");
  const body = `${intStr}.${fracStr}`;
  return sign === -1 && body !== "0.00" ? `-${body}` : body;
}

/** 千分位格式化，precision 控制小数位（默认 2） */
export function formatMoney(amount: string, precision = 2): string {
  const rounded = roundTo(amount, precision);
  const intStr = rounded.intPart || "0";
  // 千分位
  const withCommas = intStr.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const fracStr = rounded.fracPart.padEnd(precision, "0");
  const body = precision > 0 ? `${withCommas}.${fracStr}` : withCommas;
  return rounded.sign === -1 && body !== "0" ? `-${body}` : body;
}

// ────────────── 人民币大写 ──────────────
const CN_DIGITS = ["零", "壹", "贰", "叁", "肆", "伍", "陆", "柒", "捌", "玖"] as const;
const CN_UNITS = ["", "拾", "佰", "仟"] as const;
const CN_GROUP_UNITS = ["", "万", "亿", "兆"] as const;

function cnGroup(absInt: string): string {
  // 每 4 位一组
  const groups: string[] = [];
  let s = absInt;
  while (s.length > 0) {
    groups.unshift(s.slice(-4));
    s = s.slice(0, -4);
  }
  let result = "";
  let groupZero = false; // 上一组是否全零
  for (let gi = 0; gi < groups.length; gi++) {
    const group = groups[gi]!;
    const groupUnit = CN_GROUP_UNITS[groups.length - 1 - gi]!;
    let groupStr = "";
    let hasNonZero = false;
    for (let i = 0; i < group.length; i++) {
      const d = parseInt(group[i]!, 10);
      const unit = CN_UNITS[group.length - 1 - i]!;
      if (d === 0) {
        if (hasNonZero) groupStr += "零";
      } else {
        groupStr += CN_DIGITS[d] + unit;
        hasNonZero = true;
      }
    }
    if (hasNonZero) {
      // 去掉尾部的"零"
      groupStr = groupStr.replace(/零+$/, "");
      if (groupZero) groupStr = "零" + groupStr;
      result += groupStr + groupUnit;
      groupZero = false;
    } else {
      groupZero = true;
    }
  }
  return result || "零";
}

/** 人民币中文大写。支持负数、零、元角分。 */
export function amountInWordsCN(amount: string): string {
  const { sign, intPart, fracPart } = parseAmount(amount);
  const integer = cnGroup(intPart || "0");
  let result = integer + "元";
  if (fracPart === "" || /^0+$/.test(fracPart)) {
    result += "整";
  } else {
    const jiao = fracPart[0]!;
    const fen = fracPart[1] ?? "0";
    if (jiao === "0" && fen !== "0") {
      result += CN_DIGITS[0] + CN_DIGITS[parseInt(fen, 10)] + "分";
    } else {
      result += CN_DIGITS[parseInt(jiao, 10)] + "角";
      if (fen !== "0") result += CN_DIGITS[parseInt(fen, 10)] + "分";
    }
  }
  if (sign === -1) result = "负" + result;
  return result;
}

// ────────────── 分页 ──────────────

export interface IPaginationInput {
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortOrder?: string;
}

export interface IPaginationNormalized {
  page: number;
  pageSize: number;
  sortBy?: string;
  sortOrder: "asc" | "desc";
}

/** 校验并规范化分页参数。不合法值被修正到 [1, MAX_PAGE_SIZE]。 */
export function normalizePagination(raw?: IPaginationInput): IPaginationNormalized {
  const page = raw?.page ?? 1;
  const pageSize = raw?.pageSize ?? 20;
  const sortOrder = (raw?.sortOrder === "desc" ? "desc" : "asc") as "asc" | "desc";
  return {
    page: Math.max(1, Math.floor(page)),
    pageSize: Math.min(MAX_PAGE_SIZE, Math.max(1, Math.floor(pageSize))),
    sortBy: raw?.sortBy,
    sortOrder,
  };
}

// ────────────── HTML 转义 ──────────────

const HTML_ENTITIES: Record<string, string> = {
  "<": "&lt;",
  ">": "&gt;",
  "&": "&amp;",
  '"': "&quot;",
  "'": "&#39;",
};

/** 转义 HTML 特殊字符。空串原样返回。 */
export function escapeHtml(str: string): string {
  return str.replace(/[<>&"']/g, (c) => HTML_ENTITIES[c]!);
}
