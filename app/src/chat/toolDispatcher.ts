import { fetchAlerts, type AlertQuery } from '../api/alerts';
import { fetchDevices, type DeviceQuery } from '../api/devices';
import { createWorkOrder } from '../api/workOrders';
import type { CreateWorkOrderInput, ToolCall, ToolName } from '../types';

export interface ToolExecutionResult {
  toolCallId: string;
  toolName: ToolName;
  args: Record<string, unknown>;
  ok: boolean;
  result: unknown;
  resultCount: number;
  error?: string;
}

function parseArgs(raw: string): Record<string, unknown> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

async function dispatch(name: ToolName, args: Record<string, unknown>): Promise<unknown> {
  switch (name) {
    case 'query_devices':
      return fetchDevices(args as DeviceQuery);
    case 'query_alerts':
      return fetchAlerts(args as AlertQuery);
    case 'create_work_order': {
      const input = args as Partial<CreateWorkOrderInput>;
      if (!input.title || !input.deviceId) {
        throw new Error('create_work_order 缺少必填字段 title 或 deviceId');
      }
      return createWorkOrder({
        title: input.title,
        description: input.description ?? '',
        deviceId: input.deviceId,
        priority: input.priority ?? 'medium',
      });
    }
    default: {
      const exhaustive: never = name;
      throw new Error(`Unsupported tool: ${exhaustive as string}`);
    }
  }
}

function countResults(result: unknown): number {
  if (Array.isArray(result)) return result.length;
  if (result && typeof result === 'object') return 1;
  return 0;
}

export async function executeToolCall(call: ToolCall): Promise<ToolExecutionResult> {
  const args = parseArgs(call.function.arguments);
  try {
    const result = await dispatch(call.function.name, args);
    return {
      toolCallId: call.id,
      toolName: call.function.name,
      args,
      ok: true,
      result,
      resultCount: countResults(result),
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      toolCallId: call.id,
      toolName: call.function.name,
      args,
      ok: false,
      result: { error: message },
      resultCount: 0,
      error: message,
    };
  }
}

export async function executeToolCalls(calls: ToolCall[]): Promise<ToolExecutionResult[]> {
  return Promise.all(calls.map(executeToolCall));
}

export const TOOL_LABELS: Record<ToolName, string> = {
  query_devices: '查询设备',
  query_alerts: '查询告警',
  create_work_order: '创建工单',
};
