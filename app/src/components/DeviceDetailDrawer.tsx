import { useState } from 'react';
import { Alert, Button, Descriptions, Drawer, Spin, Tag } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { fetchDeviceDetail } from '../api/devices';
import { ALERT_LEVEL_LABELS, STATUS_LABELS } from '../types';
import { StatusPill } from './StatusPill';
import { DeviceAlertPanel } from './DeviceAlertPanel';
import { CreateWorkOrderModal } from './CreateWorkOrderModal';

interface Props {
  deviceId: string | null;
  onClose: () => void;
}

const LEVEL_COLOR: Record<'critical' | 'warning' | 'info', string> = {
  critical: 'red',
  warning: 'orange',
  info: 'blue',
};

export function DeviceDetailDrawer({ deviceId, onClose }: Props) {
  const [createOpen, setCreateOpen] = useState(false);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['device', deviceId],
    queryFn: () => fetchDeviceDetail(deviceId!),
    enabled: !!deviceId,
  });

  return (
    <Drawer
      title={data ? `${data.name} · ${data.buildingId}-${data.floor}F` : '设备详情'}
      open={!!deviceId}
      onClose={onClose}
      width={520}
      destroyOnClose
      extra={
        data && (
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => setCreateOpen(true)}
          >
            创建工单
          </Button>
        )
      }
    >
      {isLoading && <Spin />}
      {isError && (
        <Alert
          type="error"
          message="加载详情失败"
          description={error instanceof Error ? error.message : String(error)}
        />
      )}
      {data && (
        <>
          <Descriptions column={1} bordered size="small" style={{ marginBottom: 16 }}>
            <Descriptions.Item label="设备 ID">{data.id}</Descriptions.Item>
            <Descriptions.Item label="类型">{data.typeName}</Descriptions.Item>
            <Descriptions.Item label="状态">
              <StatusPill status={data.status} /> {STATUS_LABELS[data.status]}
            </Descriptions.Item>
            <Descriptions.Item label="最后更新">
              {new Date(data.lastUpdated).toLocaleString('zh-CN')}
            </Descriptions.Item>
          </Descriptions>

          <h4 style={{ margin: '16px 0 8px' }}>最近告警（接口附带）</h4>
          {data.alerts.length === 0 ? (
            <div className="muted" style={{ padding: 12 }}>
              暂无告警
            </div>
          ) : (
            <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {data.alerts.map((a) => (
                <li
                  key={a.id}
                  style={{
                    padding: '8px 12px',
                    background: '#fafafa',
                    borderRadius: 6,
                    marginBottom: 6,
                    display: 'flex',
                    gap: 12,
                    alignItems: 'center',
                  }}
                >
                  <Tag color={LEVEL_COLOR[a.level]}>{ALERT_LEVEL_LABELS[a.level]}</Tag>
                  <span style={{ flex: 1 }}>{a.message}</span>
                  <span className="muted" style={{ fontSize: 12 }}>
                    {new Date(a.timestamp).toLocaleString('zh-CN')}
                  </span>
                  {a.acknowledged && <Tag color="default">已确认</Tag>}
                </li>
              ))}
            </ul>
          )}

          <h4 style={{ margin: '24px 0 8px' }}>楼栋告警面板（修复后的组件）</h4>
          <DeviceAlertPanel buildingId={data.buildingId} />

          <CreateWorkOrderModal
            open={createOpen}
            onClose={() => setCreateOpen(false)}
            defaultDeviceId={data.id}
          />
        </>
      )}
    </Drawer>
  );
}
