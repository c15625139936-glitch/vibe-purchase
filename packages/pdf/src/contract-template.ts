// src/contract-template.ts · 合同默认模板 + 渲染函数
import { renderTemplate, escapeHtml } from "./engine.js";
import type { IContractTemplateParams } from "@vibe-purchase/contracts";

/** 可选：支持 itemList 自动从 items 数组渲染（不依赖后端预渲染） */
export interface IContractTemplateData extends IContractTemplateParams {
  /** 如果提供 items 数组，引擎会自动替换 {{#each items}} 块 */
  items?: Array<{
    lineNo?: number;
    materialCode?: string;
    materialName?: string;
    spec?: string;
    unit?: string;
    quantity: number | string;
    unitPrice: number | string;
    amount: number | string;
  }>;
}

/** 默认合同模板（HTML 片段，带 #each 块） */
export const DEFAULT_CONTRACT_TEMPLATE = `
<section class="contract">
  <header class="contract-header">
    <h1>{{contract.title}}</h1>
    <div class="meta">
      <span><b>合同号：</b>{{contract.contractNo}}</span>
      <span><b>类型：</b>{{contract.contractType}}</span>
    </div>
  </header>

  <div class="parties">
    <div class="party buyer">
      <h3>买方</h3>
      <p>{{buyer.name}}{{#if buyer.companyName}} / {{buyer.companyName}}{{/if}}</p>
      {{#if buyer.address}}<p>地址：{{buyer.address}}</p>{{/if}}
    </div>
    <div class="party supplier">
      <h3>供应商</h3>
      <p>{{supplier.name}} <code>{{supplier.supplierCode}}</code></p>
      {{#if supplier.contactName}}<p>联系人：{{supplier.contactName}}</p>{{/if}}
      {{#if supplier.address}}<p>地址：{{supplier.address}}</p>{{/if}}
    </div>
  </div>

  {{#if items}}
  <table class="items">
    <thead>
      <tr>
        <th>#</th><th>物料编码</th><th>名称</th><th>规格</th><th>单位</th><th>数量</th><th>单价</th><th>金额</th>
      </tr>
    </thead>
    <tbody>
      {{#each items}}
      <tr>
        <td>{{@index}}</td>
        <td>{{materialCode}}</td>
        <td>{{materialName}}</td>
        <td>{{spec}}</td>
        <td>{{unit}}</td>
        <td>{{quantity}}</td>
        <td>{{unitPrice}}</td>
        <td>{{amount}}</td>
      </tr>
      {{/each}}
    </tbody>
  </table>
  {{/if}}

  <footer class="contract-footer">
    <div class="total"><b>合同总金额：</b>¥{{contract.totalAmount}}</div>
    {{#if signDate}}<p>签署日期：{{signDate}}</p>{{/if}}
  </footer>
</section>
`;

/** 完整 HTML 文档（含 @media print CSS） */
export function renderContractHtml(data: IContractTemplateData, template?: string): string {
  const body = renderTemplate(template ?? DEFAULT_CONTRACT_TEMPLATE, data);
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <title>合同 - ${escapeHtml(data.contract.contractNo)}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif; max-width: 960px; margin: 0 auto; padding: 40px; color: #222; }
    h1 { margin: 0 0 8px; }
    h3 { margin: 0 0 4px; color: #333; }
    .meta { display: flex; gap: 24px; color: #666; margin-bottom: 32px; }
    .parties { display: grid; grid-template-columns: 1fr 1fr; gap: 32px; margin-bottom: 32px; }
    .party { border: 1px solid #eee; padding: 16px; border-radius: 8px; }
    .party p { margin: 4px 0; font-size: 14px; color: #555; }
    code { background: #f4f4f4; padding: 1px 6px; border-radius: 4px; }
    table.items { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
    table.items th, table.items td { border: 1px solid #ddd; padding: 8px 12px; font-size: 14px; text-align: left; }
    table.items th { background: #fafafa; }
    .contract-footer { margin-top: 32px; border-top: 2px solid #222; padding-top: 16px; }
    .total { font-size: 18px; font-weight: 600; }
    @media print {
      body { padding: 0; max-width: 100%; }
      .party { break-inside: avoid; }
      table.items { break-inside: auto; }
      table.items tr { break-inside: avoid; }
    }
    @page { margin: 16mm; }
  </style>
</head>
<body>${body}</body>
</html>`;
}
