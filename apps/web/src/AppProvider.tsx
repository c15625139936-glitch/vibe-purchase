// src/AppProvider.tsx · 组合根：useMemo 一次性建 runtime + ProcurementHooksProvider
import { useMemo, type ReactNode } from "react";
import { ConfigProvider, App as AntdApp } from "antd";
import zhCN from "antd/locale/zh_CN";
import { ProcurementHooksProvider } from "@vibe-purchase/hooks-business";
import { createBusinessRuntime, type TBusinessMode } from "@vibe-purchase/hooks-business";
import { tokenStore } from "./auth/token-store.js";
import { APP_MODE, API_BASE_URL } from "./env.js";

export interface IAppProviderProps {
  mode?: TBusinessMode;
  baseUrl?: string;
  children: ReactNode;
}

export function AppProvider(props: IAppProviderProps) {
  const runtime = useMemo(() => {
    return createBusinessRuntime({
      mode: props.mode ?? APP_MODE,
      //mode: "mock",

      baseUrl: props.baseUrl ?? API_BASE_URL,
      tokenStore,
    });
  }, [props.mode, props.baseUrl]);

  return (
    <ProcurementHooksProvider http={runtime.http} tokenStore={runtime.tokenStore}>
      <ConfigProvider locale={zhCN}>
        <AntdApp>{props.children}</AntdApp>
      </ConfigProvider>
    </ProcurementHooksProvider>
  );
}
