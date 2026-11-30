import { describe, it, expect } from "vitest";
import {
  toCents,
  multiplyAmount,
  sumAmounts,
  formatMoney,
  amountInWordsCN,
  normalizePagination,
  escapeHtml,
  MAX_PAGE_SIZE,
} from "./index.js";

describe("toCents", () => {
  it("0 → 0", () => expect(toCents("0")).toBe(0));
  it("正数", () => expect(toCents("12.34")).toBe(1234));
  it("负数", () => expect(toCents("-1.00")).toBe(-100));
  it("HALF_UP 舍入", () => expect(toCents("0.005")).toBe(1));
  it("HALF_UP 舍入 2", () => expect(toCents("0.004")).toBe(0));
  it("整数", () => expect(toCents("100")).toBe(10000));
  it("大金额", () => expect(toCents("9999999.99")).toBe(999999999));
});

describe("multiplyAmount", () => {
  it("基础乘法", () => expect(multiplyAmount("2", "10.0000")).toBe("20.00"));
  it("4 位单价 × 数量 → 2 位金额", () =>
    expect(multiplyAmount("3.125", "100.0001")).toBe("312.50"));
  it("HALF_UP 进位", () =>
    expect(multiplyAmount("1", "0.0050")).toBe("0.01"));
  it("HALF_UP 舍掉", () =>
    expect(multiplyAmount("1", "0.0040")).toBe("0.00"));
  it("负数数量", () => expect(multiplyAmount("-2", "5.0000")).toBe("-10.00"));
  it("自定义精度", () =>
    expect(multiplyAmount("1", "0.1234", 4)).toBe("0.1234"));
  it("零数量", () => expect(multiplyAmount("0", "99.9999")).toBe("0.00"));
});

describe("sumAmounts", () => {
  it("空数组", () => expect(sumAmounts([])).toBe("0.00"));
  it("基础合计", () => expect(sumAmounts(["1.00", "2.50", "3.25"])).toBe("6.75"));
  it("含零", () => expect(sumAmounts(["10.00", "0", "5.00"])).toBe("15.00"));
  it("含负数", () => expect(sumAmounts(["10.00", "-3.00", "2.00"])).toBe("9.00"));
  it("逐行舍入后合计（HALF_UP）", () =>
    expect(sumAmounts(["0.005", "0.005"])).toBe("0.02"));
});

describe("formatMoney", () => {
  it("千分位", () => expect(formatMoney("1234567.89")).toBe("1,234,567.89"));
  it("0 精度", () => expect(formatMoney("1234.56", 0)).toBe("1,235"));
  it("负数", () => expect(formatMoney("-999.00")).toBe("-999.00"));
  it("零", () => expect(formatMoney("0")).toBe("0.00"));
  it("不足千位", () => expect(formatMoney("999.99")).toBe("999.99"));
});

describe("amountInWordsCN", () => {
  it("标准金额", () => expect(amountInWordsCN("1234.56")).toBe("壹仟贰佰叁拾肆元伍角陆分"));
  it("零元", () => expect(amountInWordsCN("0")).toBe("零元整"));
  it("负数", () => expect(amountInWordsCN("-100.00")).toBe("负壹佰元整"));
  it("角分带零 — 只有分", () => expect(amountInWordsCN("100.05")).toBe("壹佰元零伍分"));
  it("角分带零 — 整角", () => expect(amountInWordsCN("100.50")).toBe("壹佰元伍角"));
  it("万级", () => expect(amountInWordsCN("12345.00")).toBe("壹万贰仟叁佰肆拾伍元整"));
});

describe("normalizePagination", () => {
  it("全默认", () => {
    const r = normalizePagination();
    expect(r.page).toBe(1);
    expect(r.pageSize).toBe(20);
  });
  it("page 非法修正", () => expect(normalizePagination({ page: 0 }).page).toBe(1));
  it("pageSize 超出上限", () =>
    expect(normalizePagination({ pageSize: 9999 }).pageSize).toBe(MAX_PAGE_SIZE));
  it("pageSize 负数修正", () =>
    expect(normalizePagination({ pageSize: -1 }).pageSize).toBe(1));
  it("sortOrder 非法", () =>
    expect(normalizePagination({ sortOrder: "xxx" }).sortOrder).toBe("asc"));
});

describe("escapeHtml", () => {
  it("空串", () => expect(escapeHtml("")).toBe(""));
  it("尖括号", () => expect(escapeHtml("<script>")).toBe("&lt;script&gt;"));
  it("引号", () => expect(escapeHtml('a"b\'c')).toBe("a&quot;b&#39;c"));
  it("&", () => expect(escapeHtml("A & B")).toBe("A &amp; B"));
  it("混合", () => expect(escapeHtml("<a href=\"x\">")).toBe("&lt;a href=&quot;x&quot;&gt;"));
});
