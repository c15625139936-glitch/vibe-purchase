// src/stories/StatusTag.stories.tsx
import type { Meta, StoryObj } from "@storybook/react";
import { StatusTag } from "@vibe-purchase/components";

const labels = {
  active: { label: "启用", color: "#52c41a" },
  draft: { label: "草稿" },
  disabled: { label: "停用", color: "#ff4d4f" },
} as const;

const meta: Meta<typeof StatusTag> = {
  title: "Components/StatusTag",
  component: StatusTag,
  tags: ["autodocs"],
};
export default meta;
type S = StoryObj<typeof StatusTag>;

export const Active: S = { args: { value: "active", labels: labels as any } };
export const Draft: S = { args: { value: "draft", labels: labels as any } };
export const Disabled: S = { args: { value: "disabled", labels: labels as any } };
export const Unknown: S = { args: { value: "xx", labels: labels as any, fallback: "未知" } };
