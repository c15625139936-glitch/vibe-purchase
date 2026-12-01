// src/pages/Register.tsx
import { useState } from "react";
import { Form, Input, Button, Card, App } from "antd";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@vibe-purchase/hooks-business";

export function Register() {
  const { register } = useAuth();
  const nav = useNavigate();
  const [loading, setLoading] = useState(false);
  const { message } = App.useApp();

  const handleSubmit = async (values: { username: string; password: string; email?: string }) => {
    setLoading(true);
    try {
      const ok = await register(values.username, values.password, values.email);
      if (!ok) {
        message.error("注册失败（用户名可能已存在）");
        return;
      }
      message.success("注册成功，已自动登录");
      nav("/dashboard", { replace: true });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#f5f5f5" }}>
      <Card style={{ width: 380, boxShadow: "0 4px 24px rgba(0,0,0,0.06)" }} title="注册 Vibe Purchase">
        <Form layout="vertical" onFinish={handleSubmit} disabled={loading}>
          <Form.Item name="username" label="用户名" rules={[{ required: true, min: 3, message: "3 字符以上" }]}>
            <Input placeholder="3+ 字符" />
          </Form.Item>
          <Form.Item name="password" label="密码" rules={[{ required: true, min: 8, message: "至少 8 位" }]}>
            <Input.Password placeholder="至少 8 位" />
          </Form.Item>
          <Form.Item name="email" label="邮箱（可选）">
            <Input placeholder="name@example.com" />
          </Form.Item>
          <Button block type="primary" htmlType="submit" loading={loading}>注册并登录</Button>
        </Form>
        <div style={{ marginTop: 12, textAlign: "center", fontSize: 13, color: "#666" }}>
          已有账号？<Link to="/login">去登录</Link>
        </div>
      </Card>
    </div>
  );
}
