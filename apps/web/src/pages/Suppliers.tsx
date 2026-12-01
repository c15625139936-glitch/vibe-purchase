// src/pages/Suppliers.tsx · 供应商 CRUD（unknown 转 any 明确化）
import { useState } from "react";
import { Button, Table, Form, Input, Modal, Space, Popconfirm, App, Card, Select } from "antd";
import { PageHeader } from "./PageHeader.js";
import { useProcurement } from "@vibe-purchase/hooks-business";
import { SupplierName } from "@vibe-purchase/biz-components";
import { StatusTag } from "@vibe-purchase/components";

const CODE_RE = /^SUP\d{4,}$/;
const CREDIT_RE = /^[0-9A-Z]{18}$/;
const labels = {
  active: { label: "启用", color: "#52c41a" },
  draft: { label: "草稿" },
  disabled: { label: "停用", color: "#ff4d4f" },
} as const;

type RowT = { id: string; supplierCode: string; name: string; creditCode: string; grade?: string; status?: string };

export function Suppliers() {
  const { hooks } = useProcurement();
  const { message } = App.useApp();
  const list = hooks.supplierHooks.useList();
  const create = hooks.supplierHooks.useCreate();
  const update = hooks.supplierHooks.useUpdate();
  const remove = hooks.supplierHooks.useRemove();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<RowT | null>(null);
  const [form] = Form.useForm();

  const handleCreate = () => { setEditing(null); form.resetFields(); setModalOpen(true); };
  const handleEdit = (row: RowT) => { setEditing(row); form.setFieldsValue(row); setModalOpen(true); };
  const handleDelete = async (id: string) => {
    try { await remove.mutate(id as any); message.success("删除成功"); } catch { message.error("删除失败"); }
  };
  const handleSubmit = async () => {
    const v = await form.validateFields();
    if (!CODE_RE.test(v.supplierCode)) { message.error("编码格式：SUP+4 位数字"); return; }
    if (!CREDIT_RE.test(v.creditCode)) { message.error("信用代码：18 位大写字母或数字"); return; }
    try {
      const payload = { status: "active", ...v };
      if (editing) await update.mutate({ ...payload, id: editing.id });
      else await create.mutate(payload);
      setModalOpen(false); list.refetch(); message.success("保存成功");
    } catch (e: any) { message.error(e?.message ?? "保存失败"); }
  };

  const rows = (list.items ?? []) as RowT[];

  return (
    <div>
      <PageHeader title="供应商管理" subtitle="SUP+4 编码 · 统一社会信用代码 18 位"
        extra={<Button type="primary" onClick={handleCreate}>新建供应商</Button>} />
      <Card>
        <Table<RowT> rowKey="id" loading={list.loading} dataSource={rows}
          columns={[
            { title: "编码", dataIndex: "supplierCode", width: 110 },
            { title: "名称", dataIndex: "name", render: (_, r) => <SupplierName name={r.name} supplierCode={r.supplierCode} grade={r.grade} /> },
            { title: "统一信用代码", dataIndex: "creditCode", width: 200 },
            { title: "等级", dataIndex: "grade", width: 80 },
            { title: "状态", dataIndex: "status", width: 100, render: (v: any) => <StatusTag value={v} labels={labels as any} /> },
            { title: "操作", width: 160, render: (_, r) => (
              <Space>
                <a onClick={() => handleEdit(r)}>编辑</a>
                <Popconfirm title="确认删除？" onConfirm={() => handleDelete(r.id)}><a style={{ color: "#ff4d4f" }}>删除</a></Popconfirm>
              </Space>
            )},
          ]} />
      </Card>

      <Modal open={modalOpen} title={editing ? "编辑供应商" : "新建供应商"}
        onCancel={() => setModalOpen(false)} onOk={handleSubmit}>
        <Form form={form} layout="vertical" initialValues={{ status: "active", grade: "A" }}>
          <Form.Item name="supplierCode" label="编码" rules={[{ required: true, pattern: CODE_RE, message: "SUP+4 位数字" }]}>
            <Input placeholder="SUP0001" disabled={!!editing} />
          </Form.Item>
          <Form.Item name="creditCode" label="统一社会信用代码" rules={[{ required: true, pattern: CREDIT_RE, message: "18 位大写字母或数字" }]}>
            <Input placeholder="91310000MA0000000X" maxLength={18} />
          </Form.Item>
          <Form.Item name="name" label="名称" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="grade" label="等级">
            <Select options={[{ value: "A", label: "A 级" }, { value: "B", label: "B 级" }, { value: "C", label: "C 级" }]} />
          </Form.Item>
          <Form.Item name="status" label="状态">
            <Select options={[{ value: "active", label: "启用" }, { value: "draft", label: "草稿" }, { value: "disabled", label: "停用" }]} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
