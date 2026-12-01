// src/pages/Login.tsx
import { useState } from "react";
import { Form, Input, Button, Card, App } from "antd";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@vibe-purchase/hooks-business";

export function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [loading, setLoading] = useState(false);
  const { message } = App.useApp();

  const handleSubmit = async (values: { username: string; password: string }) => {
    setLoading(true);
    try {
      const ok = await login(values.username, values.password);
      if (!ok) {
        message.error("用户名或密码错误");
        return;
      }
      const from = new URLSearchParams(loc.search).get("from") ?? "/dashboard";
      nav(from, { replace: true });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#f5f5f5" }}>
      <Card style={{ width: 360, boxShadow: "0 4px 24px rgba(0,0,0,0.06)" }} title="登录 Vibe Purchase">
        <Form layout="vertical" onFinish={handleSubmit} disabled={loading}>
          <Form.Item name="username" label="用户名" rules={[{ required: true, message: "请输入用户名" }]}>
            <Input placeholder="请输入用户名" />
          </Form.Item>
          <Form.Item name="password" label="密码" rules={[{ required: true, message: "请输入密码" }]}>
            <Input.Password placeholder="至少 8 位" />
          </Form.Item>
          <Button block type="primary" htmlType="submit" loading={loading}>登录</Button>
        </Form>
        <div style={{ marginTop: 12, textAlign: "center", fontSize: 13, color: "#666" }}>
          还没账号？<Link to="/register">去注册</Link>
        </div>
      </Card>
    </div>
  );
}
