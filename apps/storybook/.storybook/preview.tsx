import type { Preview } from "@storybook/react";
import { ConfigProvider, App as AntdApp } from "antd";
import zhCN from "antd/locale/zh_CN";
import "antd/dist/reset.css";
import { QueryCache, QueryCacheProvider } from "@vibe-purchase/request-react";
import { ProcurementHooksProvider } from "@vibe-purchase/hooks-business";
import { createBusinessRuntime } from "@vibe-purchase/hooks-business";
import { StrictMode } from "react";

const runtime = createBusinessRuntime({ mode: "mock" });
const cache = new QueryCache();

const preview: Preview = {
  decorators: [
    (Story) => (
      <StrictMode>
        <QueryCacheProvider cache={cache} client={runtime.http}>
          <ProcurementHooksProvider http={runtime.http} tokenStore={runtime.tokenStore}>
            <ConfigProvider locale={zhCN}>
              <AntdApp>
                <div style={{ padding: 24, minHeight: "100vh", background: "#fafafa" }}>
                  <Story />
                </div>
              </AntdApp>
            </ConfigProvider>
          </ProcurementHooksProvider>
        </QueryCacheProvider>
      </StrictMode>
    ),
  ],
};

export default preview;
