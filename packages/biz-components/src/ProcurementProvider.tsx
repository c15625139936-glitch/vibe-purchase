// src/ProcurementProvider.tsx · 直接 re-export hooks-business 的 Provider + useProcurementHooks 便捷 hook
import { useProcurement } from "@vibe-purchase/hooks-business";
export { ProcurementHooksProvider } from "@vibe-purchase/hooks-business";
export type { IProcurementHooks } from "@vibe-purchase/hooks-business";

// 业务侧便捷 hook：直接拿六套 entity hooks
export function useProcurementHooks() {
  const { hooks } = useProcurement();
  return hooks;
}
export { useProcurement };
