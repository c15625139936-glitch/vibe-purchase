// src/stories/NameComponents.stories.tsx
import type { Meta, StoryObj } from "@storybook/react";
import { SupplierName, MaterialName } from "@vibe-purchase/biz-components";

const sup: Meta<typeof SupplierName> = {
  title: "Biz/SupplierName",
  component: SupplierName,
  tags: ["autodocs"],
};
export default sup;

export const FullProps: StoryObj<typeof SupplierName> = {
  args: { name: "上海某某有限公司", supplierCode: "SUP0001", grade: "A" },
};
export const Minimal: StoryObj<typeof SupplierName> = {
  args: { name: "小厂" },
};
export const WithTooltip: StoryObj<typeof SupplierName> = {
  args: { name: "北京科技", supplierCode: "SUP0042", grade: "B", creditCode: "91310000MA0000000X" },
};

// MaterialName
const mat: Meta<typeof MaterialName> = {
  title: "Biz/MaterialName",
  component: MaterialName,
  tags: ["autodocs"],
};
export const Material: StoryObj<typeof MaterialName> = {
  args: { name: "铝合金型材", materialCode: "MAT-A001", unit: "kg" },
};
export const MaterialWithSpec: StoryObj<typeof MaterialName> = {
  args: { name: "不锈钢螺丝", materialCode: "MAT-B002", spec: "M6×20", unit: "个" },
};
