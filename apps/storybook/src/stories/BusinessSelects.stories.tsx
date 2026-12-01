// src/stories/BusinessSelects.stories.tsx
import type { Meta, StoryObj } from "@storybook/react";
import { SupplierSelect, MaterialSelect } from "@vibe-purchase/biz-components";

const sup: Meta<typeof SupplierSelect> = {
  title: "Biz/SupplierSelect",
  component: SupplierSelect,
  tags: ["autodocs"],
};
export default sup;

export const Supplier: StoryObj<typeof SupplierSelect> = {
  args: { placeholder: "选择供应商" },
};
export const Material: StoryObj<typeof MaterialSelect> = {
  args: { placeholder: "选择物料" },
};
