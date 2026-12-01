// src/pages/Contracts.tsx · 合同管理（CRUD + submit + 导出 Blob）
import { useState } from "react";
import { Card, Table, App, Button, Form, Input, Modal, Select, Space, Popconfirm, Tag } from "antd";
import { PageHeader } from "./PageHeader.js";
import { useProcurement } from "@vibe-purchase/hooks-business";
import { MoneyText } from "@vibe-purchase/components";
import { z } from "zod";

const CONTRACT_NO_RE = /^(NDA|PO)-\d{4}-\d{6}$/;
const AMOUNT_RE = /^\d+(\.\d{1,2})?$/;

export function Contracts() {
  const { hooks, http } = useProcurement();
  const { message } = App.useApp();
  const list = hooks.contractHooks.useList();
  const create = hooks.contractHooks.useCreate();
  const update = hooks.contractHooks.useUpdate();
  const remove = hooks.contractHooks.useRemove();
  const suppliers = hooks.supplierHooks.useList();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form] = Form.useForm();

  const rows = list.items ?? [];
  const supRows = suppliers.items ?? [];

  // submit / export 是 custom action，hooks 层没封装，直接走 http
  const handleSubmit = async (row: any) => {
    try {
      // POST /api/contracts/:id/submit
      await (http as any).post?.(`/contracts/${row.id}/submit`);
      message.success("已提交");
      list.refetch();
    } catch { message.error("提交失败（draft→submitted 才允许）"); }
  };

  const handleExport = async (row: any) => {
    try {
      // GET /api/contracts/:id/export → Blob
      const r = await (http as any).get?.(`/contracts/${row.id}/export`);
      if (!r) { message.error("后端未实现导出"); return; }
      const blob = new Blob([typeof r === "string" ? r : JSON.stringify(r)], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${row.contractNo}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      message.success("已下载");
    } catch { message.error("导出失败"); }
  };

  const handleSubmitForm = async () => {
    let v: any;
    try {
      v = await form.validateFields();
      console.log("✅ validateFields OK, keys:", Object.keys(v));
    } catch (e: any) {
      console.log("❌ validateFields FAILED:", JSON.stringify(e?.errorFields ?? e?.message ?? e).slice(0, 500));
      message.error(e?.message ?? "表单校验失败");
      return;
    }
    const check = z.object({
      contractNo: z.string().regex(CONTRACT_NO_RE, "合同号格式错误"),
      contractType: z.enum(["PO", "NDA"]),
      totalAmount: z.string().regex(AMOUNT_RE, "金额最多 2 位小数"),
    }).passthrough().safeParse(v);
    if (!check.success) {
      const issues = check.error.issues;
      console.log("❌ ZOD ISSUES:", JSON.stringify(issues).slice(0, 500));
      message.error(issues.map((i: any) => `${i.path?.join(".") || ""}: ${i.message}`).join("; "));
      return;
    }
    try {
      // 加 status: "draft"（前端 Modal 没 status Form.Item，但 server 要求必填）
      const payload = { status: "draft", ...v };
      if (editing) await update.mutate({ ...payload, id: editing.id });
      else await create.mutate(payload);
      setModalOpen(false); list.refetch(); message.success("保存成功");
    } catch (e: any) {
      console.log("❌ create.mutate FAILED:", e);
      message.error(e?.message ?? "保存失败");
    }
  };

  return (
    <div>
      <PageHeader title="合同管理" subtitle="PO / NDA 合同号正则 · 金额 2 位小数"
        extra={<Button type="primary" onClick={() => { setEditing(null); form.resetFields(); setModalOpen(true); }}>新建合同</Button>} />
      <Card><Table
        rowKey="id" loading={list.loading} dataSource={rows}
        columns={[
          { title: "合同号", dataIndex: "contractNo", width: 180 },
          { title: "类型", dataIndex: "contractType", width: 80, render: (v: any) => <Tag color={v === "PO" ? "blue" : "purple"}>{v}</Tag> },
          { title: "供应商", dataIndex: "supplierId", render: (v: any) => supRows.find((s: any) => s.id === v)?.name ?? "-" },
          { title: "标题", dataIndex: "title" },
          { title: "金额", dataIndex: "totalAmount", render: (v: any) => <MoneyText value={v} precision={2} /> },
          { title: "状态", dataIndex: "status", width: 100 },
          { title: "操作", width: 280, render: (_, r: any) => (
            <Space wrap>
              {r.status === "draft" && <Button size="small" type="primary" onClick={() => handleSubmit(r)}>提交</Button>}
              <Button size="small" onClick={() => handleExport(r)}>导出</Button>
              <a onClick={() => { setEditing(r); form.setFieldsValue(r); setModalOpen(true); }}>编辑</a>
              <Popconfirm title="确认删除？" onConfirm={async () => {
                try { await remove.mutate(r.id); message.success("OK"); list.refetch(); } catch { message.error("删除失败"); }
              }}><a style={{ color: "#ff4d4f" }}>删除</a></Popconfirm>
            </Space>
          )},
        ]}
      /></Card>

      <Modal open={modalOpen} title={editing ? "编辑合同" : "新建合同"} onCancel={() => setModalOpen(false)} onOk={handleSubmitForm}>
        <Form form={form} layout="vertical" initialValues={{ status: "draft" }}>
          <Form.Item name="contractNo" label="合同号 (PO-YYYY-NNNNNN)" rules={[{ required: true, pattern: CONTRACT_NO_RE }]}>
            <Input placeholder="PO-2026-000001 / NDA-2026-000002" disabled={!!editing} />
          </Form.Item>
          <Form.Item name="contractType" label="类型" rules={[{ required: true }]}>
            <Select options={[{ value: "PO", label: "采购合同 PO" }, { value: "NDA", label: "保密协议 NDA" }]} disabled={!!editing} />
          </Form.Item>
          <Form.Item name="supplierId" label="供应商" rules={[{ required: true }]}>
            <Select options={supRows.map((s: any) => ({ value: s.id, label: `${s.supplierCode} · ${s.name}` }))} />
          </Form.Item>
          <Form.Item name="title" label="标题" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="totalAmount" label="金额（2 位小数）" rules={[{ required: true, pattern: AMOUNT_RE, message: "如 100000.00" }]}>
            <Input placeholder="100000.00" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
