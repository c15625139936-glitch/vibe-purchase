// src/pages/Dashboard.tsx · 工作台壳子（mock 模式下展示已 seed 资源概览）
import { Row, Col, Card, Statistic } from "antd";
import { PageHeader } from "./PageHeader.js";
import { useProcurement } from "@vibe-purchase/hooks-business";
import { useMemo } from "react";

export function Dashboard() {
  const { hooks } = useProcurement();
  const s = hooks.supplierHooks.useList();
  const m = hooks.materialHooks.useList();
  const c = hooks.contractHooks.useList();

  const totalAmount = useMemo(() => {
    const rows = c.items ?? [];
    return rows.reduce((sum: number, r: any) => sum + Number(r.totalAmount ?? 0), 0).toFixed(2);
  }, [c.items]);

  return (
    <div>
      <PageHeader title="工作台" subtitle="已 seed 数据概览" />
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} md={6}><Card><Statistic title="供应商" value={s.items?.length ?? 0} loading={s.loading} /></Card></Col>
        <Col xs={24} sm={12} md={6}><Card><Statistic title="物料" value={m.items?.length ?? 0} loading={m.loading} /></Card></Col>
        <Col xs={24} sm={12} md={6}><Card><Statistic title="合同" value={c.items?.length ?? 0} loading={c.loading} /></Card></Col>
        <Col xs={24} sm={12} md={6}><Card><Statistic title="合同总金额" prefix="¥" value={totalAmount} loading={c.loading} /></Card></Col>
      </Row>
    </div>
  );
}
