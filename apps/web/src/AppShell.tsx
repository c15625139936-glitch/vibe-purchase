// src/AppShell.tsx · Sider 六菜单 + Header 用户/退出 + Outlet（含可选 children 用于 404）
import { Layout, Menu, Dropdown, Avatar } from "antd";
import { Outlet, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@vibe-purchase/hooks-business";
import type { ReactNode } from "react";

const { Header, Sider, Content } = Layout;

const MENU = [
  { key: "/dashboard", label: "📊 工作台" },
  { key: "/suppliers", label: "🏭 供应商" },
  { key: "/material-categories", label: "📁 物料分类" },
  { key: "/materials", label: "📦 物料" },
  { key: "/pricing", label: "💰 定价" },
  { key: "/contracts", label: "📝 合同" },
];

export function AppShell({ children }: { children?: ReactNode }) {
  const nav = useNavigate();
  const loc = useLocation();
  const { user, logout } = useAuth();

  return (
    <Layout style={{ minHeight: "100vh" }}>
      <Sider breakpoint="lg" collapsible>
        <div style={{ color: "#fff", padding: "16px 20px", fontSize: 16, fontWeight: 600 }}>
          Vibe Purchase
        </div>
        <Menu
          theme="dark" mode="inline"
          selectedKeys={[loc.pathname]}
          items={MENU as any}
          onClick={({ key }) => nav(key)}
        />
      </Sider>
      <Layout>
        <Header style={{ background: "#fff", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 24px", borderBottom: "1px solid #f0f0f0" }}>
          <span style={{ fontSize: 14, color: "#999" }}>{(MENU as any[]).find((m) => m.key === loc.pathname)?.label ?? ""}</span>
          <Dropdown
            menu={{
              items: [
                { key: "me", label: user?.username ?? "我" },
                { type: "divider" as const },
                { key: "logout", label: "退出登录", danger: true },
              ],
              onClick: ({ key }) => {
                if (key === "logout") { logout(); nav("/login"); }
              },
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
              <Avatar size="small">{user?.username?.[0]?.toUpperCase() ?? "?"}</Avatar>
              <span>{user?.username ?? "未登录"}</span>
            </div>
          </Dropdown>
        </Header>
        <Content style={{ padding: 24, background: "#f5f5f5" }}>
          {children ?? <Outlet />}
        </Content>
      </Layout>
    </Layout>
  );
}
