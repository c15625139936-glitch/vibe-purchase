// src/pages/Pricing.tsx · 定价管理（单价 4 位 · 默认 CNY/active/起始日当天）
import { useState } from "react";
import { Card, Table, App, Button, Form, InputNumber, Modal, Select, DatePicker, Space, Popconfirm } from "antd";
import { PageHeader } from "./PageHeader.js";
import { useProcurement } from "@vibe-purchase/hooks-business";
import dayjs from "dayjs";
import { MoneyText } from "@vibe-purchase/components";

export function Pricing() {
  const { hooks } = useProcurement();
  const { message } = App.useApp();
  const list = hooks.pricingHooks.useList();
  const create = hooks.pricingHooks.useCreate();
  const update = hooks.pricingHooks.useUpdate();
  const remove = hooks.pricingHooks.useRemove();
  const suppliers = hooks.supplierHooks.useList();
  const materials = hooks.materialHooks.useList();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form] = Form.useForm();

  const rows = list.items ?? [];
  const supRows = suppliers.items ?? [];
  const matRows = materials.items ?? [];

  const handleSubmit = async () => {
    const v = await form.validateFields();
    // unitPrice: InputNumber 可能返回 number，必须显式转字符串
    v.unitPrice = String(v.unitPrice);
    v.effectiveFrom = v.effectiveFrom ? v.effectiveFrom.format("YYYY-MM-DD") : dayjs().format("YYYY-MM-DD");
    try {
      if (editing) await update.mutate({ ...v, id: editing.id });
      else await create.mutate(v);
      setModalOpen(false); list.refetch(); message.success("保存成功");
    } catch (e: any) { message.error(e?.message ?? "保存失败"); }
  };

  return (
    <div>
      <PageHeader title="定价管理" subtitle="单价 4 位小数 · 默认 CNY / active / 起始日当天"
        extra={<Button type="primary" onClick={() => { setEditing(null); form.resetFields(); form.setFieldsValue({ effectiveFrom: dayjs(), currency: "CNY", status: "active" }); setModalOpen(true); }}>新建定价</Button>} />
      <Card><Table
        rowKey="id" loading={list.loading} dataSource={rows}
        columns={[
          { title: "供应商", dataIndex: "supplierId", render: (v: any) => supRows.find((s: any) => s.id === v)?.name ?? "-" },
          { title: "物料", dataIndex: "materialId", render: (v: any) => matRows.find((m: any) => m.id === v)?.name ?? "-" },
          { title: "单价", dataIndex: "unitPrice", render: (v: any) => <MoneyText value={v} precision={4} /> },
          { title: "起始日", dataIndex: "effectiveFrom" },
          { title: "币种", dataIndex: "currency" },
          { title: "状态", dataIndex: "status" },
          { title: "操作", width: 160, render: (_, r: any) => (
            <Space>
              <a onClick={() => { setEditing(r); form.setFieldsValue({ ...r, effectiveFrom: r.effectiveFrom ? dayjs(r.effectiveFrom) : undefined }); setModalOpen(true); }}>编辑</a>
              <Popconfirm title="确认删除？" onConfirm={async () => {
                try { await remove.mutate(r.id); message.success("OK"); list.refetch(); } catch { message.error("删除失败"); }
              }}><a style={{ color: "#ff4d4f" }}>删除</a></Popconfirm>
            </Space>
          )},
        ]}
      /></Card>

      <Modal open={modalOpen} title={editing ? "编辑" : "新建"} onCancel={() => setModalOpen(false)} onOk={handleSubmit}>
        <Form form={form} layout="vertical" initialValues={{ currency: "CNY", status: "active" }}>
          <Form.Item name="supplierId" label="供应商" rules={[{ required: true }]}>
            <Select options={supRows.map((s: any) => ({ value: s.id, label: `${s.supplierCode} · ${s.name}` }))} />
          </Form.Item>
          <Form.Item name="materialId" label="物料" rules={[{ required: true }]}>
            <Select options={matRows.map((m: any) => ({ value: m.id, label: `${m.materialCode} · ${m.name}` }))} />
          </Form.Item>
          <Form.Item name="unitPrice" label="单价（4 位）" rules={[{ required: true }]}>
            <InputNumber min={0} step={0.0001} precision={4} style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item name="effectiveFrom" label="起始日"><DatePicker style={{ width: "100%" }} /></Form.Item>
          <Form.Item name="currency" label="币种"><Select options={["CNY", "USD", "EUR"].map((c) => ({ value: c, label: c }))} /></Form.Item>
          <Form.Item name="status" label="状态"><Select options={["active", "draft"].map((s) => ({ value: s, label: s }))} /></Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
