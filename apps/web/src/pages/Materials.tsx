// src/pages/Materials.tsx · 物料管理（品类回填）
import { useState } from "react";
import { Card, Table, App, Button, Form, Input, Modal, Select, Space, Popconfirm } from "antd";
import { PageHeader } from "./PageHeader.js";
import { useProcurement } from "@vibe-purchase/hooks-business";
import { MaterialName } from "@vibe-purchase/biz-components";

const MAT_CODE_RE = /^MAT-[A-Z]\d{3,}$/;

export function Materials() {
  const { hooks } = useProcurement();
  const { message } = App.useApp();
  const list = hooks.materialHooks.useList();
  const create = hooks.materialHooks.useCreate();
  const update = hooks.materialHooks.useUpdate();
  const remove = hooks.materialHooks.useRemove();
  const cats = hooks.materialCategoryHooks.useList();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form] = Form.useForm();

  const rows = list.items ?? [];
  const catRows = cats.items ?? [];

  const handleSubmit = async () => {
    const v = await form.validateFields();
    try {
      const payload = { status: "active", ...v };
      if (editing) await update.mutate({ ...payload, id: editing.id });
      else await create.mutate(payload);
      setModalOpen(false); list.refetch(); message.success("保存成功");
    } catch (e: any) { message.error(e?.message ?? "保存失败"); }
  };

  return (
    <div>
      <PageHeader title="物料管理" subtitle="品类回填 · 规格/单位"
        extra={<Button type="primary" onClick={() => { setEditing(null); form.resetFields(); setModalOpen(true); }}>新建物料</Button>} />
      <Card><Table
        rowKey="id" loading={list.loading} dataSource={rows}
        columns={[
          { title: "编码", dataIndex: "materialCode", width: 120 },
          { title: "名称", dataIndex: "name", render: (_, r: any) => <MaterialName name={r.name} materialCode={r.materialCode} unit={r.unit} /> },
          { title: "品类", dataIndex: "categoryId", render: (v: any) => catRows.find((c: any) => c.id === v)?.name ?? "-" },
          { title: "规格", dataIndex: "spec" },
          { title: "单位", dataIndex: "unit", width: 80 },
          { title: "状态", dataIndex: "status", width: 90 },
          { title: "操作", width: 160, render: (_, r: any) => (
            <Space>
              <a onClick={() => { setEditing(r); form.setFieldsValue(r); setModalOpen(true); }}>编辑</a>
              <Popconfirm title="确认删除？" onConfirm={async () => {
                try { await remove.mutate(r.id); message.success("OK"); list.refetch(); } catch { message.error("删除失败"); }
              }}><a style={{ color: "#ff4d4f" }}>删除</a></Popconfirm>
            </Space>
          )},
        ]}
      /></Card>

      <Modal open={modalOpen} title={editing ? "编辑" : "新建"} onCancel={() => setModalOpen(false)} onOk={handleSubmit}>
        <Form form={form} layout="vertical" initialValues={{ status: "active" }}>
          <Form.Item name="materialCode" label="编码" rules={[{ required: true, pattern: MAT_CODE_RE, message: "MAT-[A-Z]000 格式" }]}>
            <Input disabled={!!editing} />
          </Form.Item>
          <Form.Item name="name" label="名称" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="categoryId" label="品类（回填）" rules={[{ required: true }]}>
            <Select options={catRows.map((c: any) => ({ value: c.id, label: `${c.categoryCode} · ${c.name}` }))} placeholder="请选择品类" />
          </Form.Item>
          <Form.Item name="spec" label="规格"><Input placeholder="如 100×100×100" /></Form.Item>
          <Form.Item name="unit" label="单位" rules={[{ required: true }]}><Input placeholder="kg / pcs / 个" /></Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
