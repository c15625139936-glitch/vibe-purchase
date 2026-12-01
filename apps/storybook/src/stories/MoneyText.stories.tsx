// src/stories/MoneyText.stories.tsx
import type { Meta, StoryObj } from "@storybook/react";
import { MoneyText } from "@vibe-purchase/components";

const meta: Meta<typeof MoneyText> = {
  title: "Components/MoneyText",
  component: MoneyText,
  tags: ["autodocs"],
};
export default meta;
type S = StoryObj<typeof MoneyText>;

export const Default: S = { args: { value: 1234.56 } };
export const HighPrecision: S = { args: { value: 0.0001, precision: 4 } };
export const NegativeRed: S = { args: { value: -100, precision: 2, negativeRed: true } };
export const CNY: S = { args: { value: 1000000, currency: "CNY" } };
