// src/stories/QueryPanel.stories.tsx
import type { Meta, StoryObj } from "@storybook/react";
import { QueryPanel, SupplierQueryPanel } from "@vibe-purchase/biz-components";

const meta: Meta<typeof QueryPanel> = {
  title: "Biz/QueryPanel",
  component: QueryPanel,
  tags: ["autodocs"],
};
export default meta;

export const Simple: StoryObj<typeof QueryPanel> = {
  args: {
    fields: [
      { key: "name", label: "名称", placeholder: "请输入" },
      { key: "code", label: "编码", placeholder: "如 SUP0001" },
      { key: "status", label: "状态", type: "select", options: [
        { label: "启用", value: "active" },
        { label: "停用", value: "disabled" },
      ] },
    ],
    initialValues: { name: "" },
  },
};

export const SupplierPreset: StoryObj<typeof SupplierQueryPanel> = {
  render: () => <SupplierQueryPanel onSearch={(v) => alert(JSON.stringify(v))} onReset={() => alert("reset")} />,
};
