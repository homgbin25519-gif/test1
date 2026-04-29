import { useMemo, useState } from 'react';
import { Alert, Button, Empty, Select, Spin, Table } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useQuery } from '@tanstack/react-query';
import { fetchDevices } from '../api/devices';
import { useStore } from '../store';
import {
  STATUS_LABELS,
  TYPE_LABELS,
  type Device,
  type DeviceStatus,
  type DeviceType,
} from '../types';
import { StatusPill } from './StatusPill';
import { DeviceDetailDrawer } from './DeviceDetailDrawer';

const ALL_STATUSES: DeviceStatus[] = ['normal', 'warning', 'fault', 'offline'];

export function Dashboard() {
  const { buildingId, statusFilter, typeFilter, setTypeFilter } = useStore();
  const [activeDeviceId, setActiveDeviceId] = useState<string | null>(null);

  // Fetch all devices for the building (without status filter) so the stat overview
  // can show counts across every status. Filtering is then applied client-side.
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['devices', buildingId],
    queryFn: () => fetchDevices({ buildingId: buildingId ?? undefined }),
    enabled: !!buildingId,
  });

  const devices = data ?? [];

  const statsByType = useMemo(() => {
    const map = new Map<DeviceType, number>();
    for (const d of devices) map.set(d.type, (map.get(d.type) ?? 0) + 1);
    return map;
  }, [devices]);

  const statsByStatus = useMemo(() => {
    const map: Record<DeviceStatus, number> = {
      normal: 0,
      warning: 0,
      fault: 0,
      offline: 0,
    };
    for (const d of devices) map[d.status]++;
    return map;
  }, [devices]);

  const filteredDevices = useMemo(() => {
    return devices.filter((d) => {
      if (statusFilter !== 'all' && d.status !== statusFilter) return false;
      if (typeFilter !== 'all' && d.type !== typeFilter) return false;
      return true;
    });
  }, [devices, statusFilter, typeFilter]);

  const columns: ColumnsType<Device> = [
    { title: '设备名称', dataIndex: 'name', key: 'name', width: 160 },
    {
      title: '楼层',
      key: 'location',
      width: 120,
      render: (_, d) => `${d.buildingId}-${d.floor}F`,
    },
    { title: '类型', dataIndex: 'typeName', key: 'type', width: 100 },
    {
      title: '状态',
      key: 'status',
      width: 100,
      render: (_, d) => <StatusPill status={d.status} />,
    },
    {
      title: '最后更新',
      key: 'lastUpdated',
      render: (_, d) => new Date(d.lastUpdated).toLocaleString('zh-CN'),
    },
  ];

  if (!buildingId) return <Empty description="请选择楼栋" />;

  return (
    <>
      <div className="section-card">
        <div className="section-header">
          <span className="section-title">统计概览</span>
          <span className="muted">{devices.length} 台设备</span>
        </div>
        <div className="stat-grid">
          {(Object.keys(TYPE_LABELS) as DeviceType[]).map((t) => (
            <div className="stat-card" key={t}>
              <div className="stat-label">{TYPE_LABELS[t]}</div>
              <div className="stat-value">{statsByType.get(t) ?? 0}</div>
            </div>
          ))}
        </div>
        <div className="stat-grid" style={{ marginBottom: 0 }}>
          {ALL_STATUSES.map((s) => (
            <div className="stat-card" key={s}>
              <div className="stat-label">{STATUS_LABELS[s]}</div>
              <div className="stat-value">{statsByStatus[s]}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="section-card">
        <div className="section-header">
          <span className="section-title">设备列表</span>
          <Select<DeviceType | 'all'>
            value={typeFilter}
            onChange={setTypeFilter}
            style={{ width: 160 }}
            options={[
              { value: 'all', label: '全部类型' },
              ...(Object.keys(TYPE_LABELS) as DeviceType[]).map((t) => ({
                value: t,
                label: TYPE_LABELS[t],
              })),
            ]}
          />
        </div>

        {isError && (
          <Alert
            type="error"
            message="加载设备失败"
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
          <Table<Device>
            rowKey="id"
            dataSource={filteredDevices}
            columns={columns}
            size="middle"
            pagination={{ pageSize: 10, hideOnSinglePage: true, showSizeChanger: false }}
            onRow={(record) => ({
              onClick: () => setActiveDeviceId(record.id),
              style: { cursor: 'pointer' },
            })}
            locale={{
              emptyText: (
                <Empty
                  description="没有匹配的设备"
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                >
                  <Button onClick={() => setTypeFilter('all')}>清除类型筛选</Button>
                </Empty>
              ),
            }}
          />
        )}
      </div>

      <DeviceDetailDrawer
        deviceId={activeDeviceId}
        onClose={() => setActiveDeviceId(null)}
      />
    </>
  );
}
