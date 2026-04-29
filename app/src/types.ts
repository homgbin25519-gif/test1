export type DeviceStatus = 'normal' | 'warning' | 'fault' | 'offline';
export type DeviceType = 'elevator' | 'hvac' | 'pump' | 'lighting' | 'fire_pressure';
export type AlertLevel = 'critical' | 'warning' | 'info';
export type WorkOrderStatus = 'pending' | 'assigned' | 'in_progress' | 'completed';
export type Priority = 'high' | 'medium' | 'low';

export interface Building {
  id: string;
  name: string;
  floors: number;
  deviceCount: number;
}

export interface Device {
  id: string;
  name: string;
  type: DeviceType;
  typeName: string;
  buildingId: string;
  floor: number;
  status: DeviceStatus;
  lastUpdated: string;
}

export interface Alert {
  id: string;
  deviceId: string;
  deviceName: string;
  buildingId?: string;
  level: AlertLevel;
  message: string;
  timestamp: string;
  acknowledged: boolean;
}

export interface DeviceDetail extends Device {
  alerts: Alert[];
}

export interface WorkOrder {
  id: string;
  title: string;
  description: string;
  deviceId: string;
  deviceName: string;
  status: WorkOrderStatus;
  priority: Priority;
  createdAt: string;
  updatedAt: string;
}

export interface CreateWorkOrderInput {
  title: string;
  description: string;
  deviceId: string;
  priority: Priority;
}

export interface ToolCall {
  id: string;
  type: 'function';
  function: {
    name: ToolName;
    arguments: string;
  };
}

export type ToolName = 'query_devices' | 'query_alerts' | 'create_work_order';

export type ChatMessage =
  | { role: 'user'; content: string }
  | { role: 'assistant'; content: string | null; tool_calls?: ToolCall[] }
  | { role: 'tool'; tool_call_id: string; content: string };

export interface ChatResponse {
  role: 'assistant';
  content: string | null;
  tool_calls?: ToolCall[];
}

export interface ApiError {
  error: string;
  message: string;
}

export const STATUS_LABELS: Record<DeviceStatus, string> = {
  normal: '正常',
  warning: '告警',
  fault: '故障',
  offline: '离线',
};

export const TYPE_LABELS: Record<DeviceType, string> = {
  elevator: '电梯',
  hvac: '空调',
  pump: '水泵',
  lighting: '照明',
  fire_pressure: '消防',
};

export const WORK_ORDER_STATUS_LABELS: Record<WorkOrderStatus, string> = {
  pending: '待派单',
  assigned: '已派单',
  in_progress: '处理中',
  completed: '已完成',
};

export const PRIORITY_LABELS: Record<Priority, string> = {
  high: '高',
  medium: '中',
  low: '低',
};

export const ALERT_LEVEL_LABELS: Record<AlertLevel, string> = {
  critical: '严重',
  warning: '警告',
  info: '信息',
};

export const NEXT_STATUS: Record<WorkOrderStatus, WorkOrderStatus | null> = {
  pending: 'assigned',
  assigned: 'in_progress',
  in_progress: 'completed',
  completed: null,
};
