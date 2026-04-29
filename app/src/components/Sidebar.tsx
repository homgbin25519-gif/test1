import { useEffect } from 'react';
import { Radio, Spin, Tag } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { fetchBuildings } from '../api/buildings';
import { useStore } from '../store';
import { STATUS_LABELS, type DeviceStatus } from '../types';

const STATUSES: Array<DeviceStatus | 'all'> = ['all', 'normal', 'warning', 'fault', 'offline'];

export function Sidebar() {
  const { buildingId, setBuildingId, statusFilter, setStatusFilter } = useStore();

  const { data: buildings, isLoading, isError } = useQuery({
    queryKey: ['buildings'],
    queryFn: fetchBuildings,
  });

  // Default to the first building once loaded.
  useEffect(() => {
    if (!buildingId && buildings && buildings.length > 0) {
      setBuildingId(buildings[0].id);
    }
  }, [buildings, buildingId, setBuildingId]);

  return (
    <aside className="app-sidebar">
      <h4>楼栋</h4>
      {isLoading && <Spin size="small" />}
      {isError && <span className="muted">加载失败</span>}
      {buildings && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {buildings.map((b) => {
            const active = b.id === buildingId;
            return (
              <button
                key={b.id}
                onClick={() => setBuildingId(b.id)}
                style={{
                  textAlign: 'left',
                  background: active ? '#e6f4ff' : 'transparent',
                  color: active ? '#1d39c4' : '#1f1f1f',
                  border: 'none',
                  padding: '8px 10px',
                  borderRadius: 6,
                  cursor: 'pointer',
                  fontWeight: active ? 600 : 400,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <span>{b.name}</span>
                <Tag color={active ? 'blue' : 'default'} style={{ marginRight: 0 }}>
                  {b.deviceCount}
                </Tag>
              </button>
            );
          })}
        </div>
      )}

      <h4>状态筛选</h4>
      <Radio.Group
        value={statusFilter}
        onChange={(e) => setStatusFilter(e.target.value)}
        style={{ display: 'flex', flexDirection: 'column', gap: 4 }}
      >
        {STATUSES.map((s) => (
          <Radio key={s} value={s}>
            {s === 'all' ? '全部' : STATUS_LABELS[s as DeviceStatus]}
          </Radio>
        ))}
      </Radio.Group>
    </aside>
  );
}
