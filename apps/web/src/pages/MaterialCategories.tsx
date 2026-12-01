// src/pages/MaterialCategories.tsx · 物料分类壳子（父级排除自身）
import { useState } from "react";
import { Card, Table, App, Button, Form, Input, Modal, Select, Space, Popconfirm } from "antd";
import { PageHeader } from "./PageHeader.js";
import { useProcurement } from "@vibe-purchase/hooks-business";

const CAT_CODE_RE = /^CAT\d{4,}$/;

export function MaterialCategories() {
  const { hooks } = useProcurement();
  const { message } = App.useApp();
  const list = hooks.materialCategoryHooks.useList();
  const create = hooks.materialCategoryHooks.useCreate();
  const update = hooks.materialCategoryHooks.useUpdate();
  const remove = hooks.materialCategoryHooks.useRemove();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form] = Form.useForm();

  const rows = list.items ?? [];
  const parentOptions = rows
    .filter((r) => r.id !== editing?.id) // 父级排除自身
    .map((r: any) => ({ value: r.id, label: `${r.categoryCode} · ${r.name}` }));

  const handleSubmit = async () => {
    const v = await form.validateFields();
    // merge default status（antd initialValues 不含 Form.Item name 的字段 validateFields 不返回）
    const payload = { status: "active", ...v };
    try {
      if (editing) await update.mutate({ ...payload, id: editing.id });
      else await create.mutate(payload);
      setModalOpen(false); list.refetch(); message.success("保存成功");
    } catch (e: any) { message.error(e?.message ?? "保存失败"); }
  };

  return (
    <div>
      <PageHeader title="物料分类管理" subtitle="CAT+4 编码 · 父级可空"
        extra={<Button type="primary" onClick={() => { setEditing(null); form.resetFields(); setModalOpen(true); }}>新建分类</Button>} />
      <Card><Table
        rowKey="id" loading={list.loading} dataSource={rows}
        columns={[
          { title: "编码", dataIndex: "categoryCode", width: 110 },
          { title: "名称", dataIndex: "name" },
          { title: "父级", dataIndex: "parentId", render: (v: any) => v ? (rows.find((r: any) => r.id === v) as any)?.name ?? "—" : "—" },
          { title: "状态", dataIndex: "status" },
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
          <Form.Item name="categoryCode" label="编码" rules={[{ required: true, pattern: CAT_CODE_RE, message: "CAT+4 位" }]}>
            <Input disabled={!!editing} />
          </Form.Item>
          <Form.Item name="name" label="名称" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="parentId" label="父级（排除自身）">
            <Select allowClear options={parentOptions} placeholder="（无父级）" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
