// contract-template.ts · 合同模板参数与占位符清单（prompt 第 5 条）

/** 合同模板占位符（{{...}} 语法） */
export const CONTRACT_TEMPLATE_PLACEHOLDERS = [
  "{{supplier.name}}",
  "{{supplier.supplierCode}}",
  "{{supplier.contactName}}",
  "{{supplier.address}}",
  "{{supplier.taxId}}",
  "{{buyer.name}}",
  "{{buyer.companyName}}",
  "{{buyer.address}}",
  "{{buyer.taxId}}",
  "{{contract.contractNo}}",
  "{{contract.title}}",
  "{{contract.totalAmount}}",
  "{{contract.contractType}}",
  "{{signDate}}",
  "{{effectiveDate}}",
  "{{expiryDate}}",
  "{{itemList}}",
] as const;

export type TContractTemplatePlaceholder = (typeof CONTRACT_TEMPLATE_PLACEHOLDERS)[number];

/** 合同模板参数（后端替换占位符时注入） */
export interface IContractTemplateParams {
  supplier: {
    name: string;
    supplierCode: string;
    contactName?: string;
    address?: string;
    taxId?: string;
  };
  buyer: {
    name: string;
    companyName?: string;
    address?: string;
    taxId?: string;
  };
  contract: {
    contractNo: string;
    title: string;
    totalAmount: string;
    contractType: "NDA" | "PO";
  };
  signDate?: string;
  effectiveDate?: string;
  expiryDate?: string;
  itemList: string; // 渲染好的明细行 HTML / 纯文本
}

/** 从模板文本里提取占位符 */
export function extractPlaceholders(template: string): string[] {
  const re = /\{\{([\w.]+)\}\}/g;
  const out = new Set<string>();
  let m;
  while ((m = re.exec(template)) !== null) out.add(m[1]!);
  return [...out];
}
