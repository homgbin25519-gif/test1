import { Button, Segmented } from 'antd';
import { MessageOutlined } from '@ant-design/icons';
import { useStore, type RouteKey } from '../store';

export function TopBar() {
  const { route, setRoute, assistantOpen, toggleAssistant } = useStore();

  return (
    <header className="app-topbar">
      <div className="app-topbar-left">
        <span className="app-brand">🏢 星汇智慧空间</span>
        <Segmented<RouteKey>
          value={route}
          onChange={(v) => setRoute(v)}
          options={[
            { label: '设备看板', value: 'dashboard' },
            { label: '工单管理', value: 'work_orders' },
          ]}
        />
      </div>
      <div>
        <Button
          type={assistantOpen ? 'primary' : 'default'}
          icon={<MessageOutlined />}
          onClick={toggleAssistant}
        >
          {assistantOpen ? '收起 AI 助手' : '展开 AI 助手'}
        </Button>
      </div>
    </header>
  );
}
