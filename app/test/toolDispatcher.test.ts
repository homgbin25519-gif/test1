import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { executeToolCall } from '../src/chat/toolDispatcher';
import type { ToolCall } from '../src/types';

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('executeToolCall', () => {
  it('dispatches query_devices to GET /api/devices with the parsed query string', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse([{ id: 'hvac_008', name: '空调_008', status: 'fault' }]),
    );

    const call: ToolCall = {
      id: 'call_1',
      type: 'function',
      function: {
        name: 'query_devices',
        arguments: JSON.stringify({ buildingId: 'B3', status: 'fault' }),
      },
    };

    const result = await executeToolCall(call);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/devices?buildingId=B3&status=fault');
    expect(init?.method ?? 'GET').toBe('GET');

    expect(result.ok).toBe(true);
    expect(result.toolCallId).toBe('call_1');
    expect(result.toolName).toBe('query_devices');
    expect(result.resultCount).toBe(1);
  });

  it('dispatches create_work_order to POST /api/work-orders with the payload', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ id: 'WO-099', priority: 'high' }, 201),
    );

    const call: ToolCall = {
      id: 'call_2',
      type: 'function',
      function: {
        name: 'create_work_order',
        arguments: JSON.stringify({
          title: '空调维修',
          description: '不制冷',
          deviceId: 'hvac_008',
          priority: 'high',
        }),
      },
    };

    const result = await executeToolCall(call);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/work-orders');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(init?.body as string)).toMatchObject({
      title: '空调维修',
      deviceId: 'hvac_008',
      priority: 'high',
    });
    expect(result.ok).toBe(true);
    expect(result.resultCount).toBe(1);
  });

  it('returns ok=false with the server error message on a non-2xx response', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ error: 'Bad request', message: 'title and deviceId are required' }, 400),
    );

    const call: ToolCall = {
      id: 'call_3',
      type: 'function',
      function: {
        name: 'create_work_order',
        // The dispatcher requires title+deviceId — supply both so the failure must
        // come from the (mocked) server, not the client guard.
        arguments: JSON.stringify({ title: 'x', deviceId: 'y' }),
      },
    };

    const result = await executeToolCall(call);

    expect(result.ok).toBe(false);
    expect(result.error).toContain('title and deviceId are required');
    expect(result.resultCount).toBe(0);
  });

  it('rejects create_work_order with missing required fields before hitting the network', async () => {
    const call: ToolCall = {
      id: 'call_4',
      type: 'function',
      function: {
        name: 'create_work_order',
        arguments: JSON.stringify({ title: '只有标题' }),
      },
    };

    const result = await executeToolCall(call);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/title|deviceId/);
  });
});
