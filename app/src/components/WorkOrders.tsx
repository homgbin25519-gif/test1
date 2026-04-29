import { useState } from 'react';
import {
  Alert,
  Button,
  Descriptions,
  Drawer,
  Empty,
  Select,
  Spin,
  Steps,
  Table,
  Tag,
  message as antdMessage,
} from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { HttpError } from '../api/client';
import { fetchWorkOrders, updateWorkOrderStatus } from '../api/workOrders';
import {
  NEXT_STATUS,
  PRIORITY_LABELS,
  WORK_ORDER_STATUS_LABELS,
  type Priority,
  type WorkOrder,
  type WorkOrderStatus,
} from '../types';
import { CreateWorkOrderModal } from './CreateWorkOrderModal';

const STATUS_TAG_COLOR: Record<WorkOrderStatus, string> = {
  pending: 'default',
  assigned: 'processing',
  in_progress: 'warning',
  completed: 'success',
};

const PRIORITY_CLASS: Record<Priority, string> = {
  high: 'priority-pill high',
  medium: 'priority-pill medium',
  low: 'priority-pill low',
};

const STATUS_ORDER: WorkOrderStatus[] = ['pending', 'assigned', 'in_progress', 'completed'];

export function WorkOrders() {
  const [statusFilter, setStatusFilter] = useState<WorkOrderStatus | 'all'>('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['workOrders', statusFilter],
    queryFn: () =>
      fetchWorkOrders(statusFilter === 'all' ? undefined : statusFilter),
  });

  const orders = data ?? [];
  const activeOrder = orders.find((o) => o.id === activeId) ?? null;

  const columns: ColumnsType<WorkOrder> = [
    { title: '编号', dataIndex: 'id', key: 'id', width: 100 },
    { title: '标题', dataIndex: 'title', key: 'title' },
    {
      title: '状态',
      key: 'status',
      width: 120,
      render: (_, o) => (
        <Tag color={STATUS_TAG_COLOR[o.status]}>{WORK_ORDER_STATUS_LABELS[o.status]}</Tag>
      ),
    },
    {
      title: '优先级',
      key: 'priority',
      width: 100,
      render: (_, o) => (
        <span className={PRIORITY_CLASS[o.priority]}>{PRIORITY_LABELS[o.priority]}</span>
      ),
    },
    {
      title: '关联设备',
      dataIndex: 'deviceName',
      key: 'deviceName',
      width: 140,
    },
    {
      title: '创建时间',
      key: 'createdAt',
      width: 180,
      render: (_, o) => new Date(o.createdAt).toLocaleString('zh-CN'),
    },
  ];

  return (
    <>
      <div className="section-card">
        <div className="section-header">
          <span className="section-title">工单列表</span>
          <div style={{ display: 'flex', gap: 12 }}>
            <Select<WorkOrderStatus | 'all'>
              value={statusFilter}
              onChange={setStatusFilter}
              style={{ width: 160 }}
              options={[
                { value: 'all', label: '全部状态' },
                ...STATUS_ORDER.map((s) => ({
                  value: s,
                  label: WORK_ORDER_STATUS_LABELS[s],
                })),
              ]}
            />
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => setCreateOpen(true)}
            >
              创建工单
            </Button>
          </div>
        </div>

        {isError && (
          <Alert
            type="error"
            message="加载工单失败"
            description={error instanceof Error ? error.message : String(error)}
            showIcon
            style={{ marginBottom: 12 }}
          />
        )}

        {isLoading ? (
          <div style={{ textAlign: 'center', padding: 40 }}>
            <Spin />
          </div>
        ) : (
          <Table<WorkOrder>
            rowKey="id"
            dataSource={orders}
            columns={columns}
            size="middle"
            pagination={{ pageSize: 10, hideOnSinglePage: true, showSizeChanger: false }}
            onRow={(record) => ({
              onClick: () => setActiveId(record.id),
              style: { cursor: 'pointer' },
            })}
            locale={{ emptyText: <Empty description="暂无工单" /> }}
          />
        )}
      </div>

      <WorkOrderDrawer order={activeOrder} onClose={() => setActiveId(null)} />

      <CreateWorkOrderModal open={createOpen} onClose={() => setCreateOpen(false)} />
    </>
  );
}

function WorkOrderDrawer({
  order,
  onClose,
}: {
  order: WorkOrder | null;
  onClose: () => void;
}) {
  const qc = useQueryClient();

  const advance = useMutation({
    mutationFn: ({ id, status }: { id: string; status: WorkOrderStatus }) =>
      updateWorkOrderStatus(id, status),
    onSuccess: () => {
      antdMessage.success('状态已更新');
      qc.invalidateQueries({ queryKey: ['workOrders'] });
    },
    onError: (err) => {
      if (err instanceof HttpError && err.status === 422) {
        antdMessage.error(`非法的状态转移：${err.message}`);
      } else {
        antdMessage.error(
          `更新失败：${err instanceof Error ? err.message : String(err)}`,
        );
      }
    },
  });

  const next = order ? NEXT_STATUS[order.status] : null;
  const currentIdx = order ? STATUS_ORDER.indexOf(order.status) : 0;

  return (
    <Drawer
      title={order ? `${order.id} · ${order.title}` : '工单详情'}
      open={!!order}
      onClose={onClose}
      width={520}
      destroyOnClose
    >
      {order && (
        <>
          <Descriptions column={1} bordered size="small" style={{ marginBottom: 16 }}>
            <Descriptions.Item label="状态">
              <Tag color={STATUS_TAG_COLOR[order.status]}>
                {WORK_ORDER_STATUS_LABELS[order.status]}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label="优先级">
              <span className={PRIORITY_CLASS[order.priority]}>
                {PRIORITY_LABELS[order.priority]}
              </span>
            </Descriptions.Item>
            <Descriptions.Item label="关联设备">
              {order.deviceName}（{order.deviceId}）
            </Descriptions.Item>
            <Descriptions.Item label="创建时间">
              {new Date(order.createdAt).toLocaleString('zh-CN')}
            </Descriptions.Item>
            <Descriptions.Item label="最后更新">
              {new Date(order.updatedAt).toLocaleString('zh-CN')}
            </Descriptions.Item>
            <Descriptions.Item label="描述">
              {order.description || <span className="muted">无描述</span>}
            </Descriptions.Item>
          </Descriptions>

          <h4 style={{ margin: '16px 0 8px' }}>状态流转</h4>
          <Steps
            size="small"
            current={currentIdx}
            status={order.status === 'completed' ? 'finish' : 'process'}
            items={STATUS_ORDER.map((s) => ({ title: WORK_ORDER_STATUS_LABELS[s] }))}
          />
          <div style={{ marginTop: 16, textAlign: 'right' }}>
            {next ? (
              <Button
                type="primary"
                loading={advance.isPending}
                onClick={() =>
                  advance.mutate({ id: order.id, status: next })
                }
              >
                推进到「{WORK_ORDER_STATUS_LABELS[next]}」
              </Button>
            ) : (
              <Tag color="success">工单已完成</Tag>
            )}
          </div>
        </>
      )}
    </Drawer>
  );
}
