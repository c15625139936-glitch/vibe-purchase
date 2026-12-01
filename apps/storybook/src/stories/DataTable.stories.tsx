// src/stories/DataTable.stories.tsx
import type { Meta, StoryObj } from "@storybook/react";
import { DataTable } from "@vibe-purchase/components";

const meta: Meta<typeof DataTable> = {
  title: "Components/DataTable",
  component: DataTable,
  tags: ["autodocs"],
};
export default meta;
type S = StoryObj<typeof DataTable<any>>;

export const Simple: S = {
  args: {
    columns: [
      { title: "ID", dataIndex: "id", width: 80 },
      { title: "名称", dataIndex: "name" },
      { title: "金额", dataIndex: "amount" },
    ],
    dataSource: [
      { id: 1, name: "张三", amount: "¥1,000" },
      { id: 2, name: "李四", amount: "¥2,500" },
    ],
    rowKey: "id",
  },
};
export const Empty: S = {
  args: {
    columns: [{ title: "名称", dataIndex: "name" }],
    dataSource: [],
    rowKey: "id",
    emptyText: "暂无数据",
  },
};
export const Loading: S = {
  args: {
    columns: [{ title: "名称", dataIndex: "name" }],
    dataSource: [],
    rowKey: "id",
    loading: true,
  },
};
