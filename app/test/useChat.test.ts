import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { useChat } from '../src/chat/useChat';
import type { ChatMessage } from '../src/types';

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

describe('useChat tool-calling loop', () => {
  it('runs the loop: tool_calls → execute → re-POST → final text response', async () => {
    // Round 1: /api/chat returns a tool_calls response (assistant wants to query devices).
    // Round 2: /api/devices returns the data.
    // Round 3: /api/chat returns the final text reply.
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({
          role: 'assistant',
          content: null,
          tool_calls: [
            {
              id: 'call_xyz',
              type: 'function',
              function: {
                name: 'query_devices',
                arguments: JSON.stringify({ buildingId: 'B3', status: 'fault' }),
              },
            },
          ],
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse([{ id: 'hvac_008', name: '空调_008', status: 'fault', floor: 5 }]),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          role: 'assistant',
          content: 'B3 栋有 1 台故障设备：空调_008（5F）',
        }),
      );

    const { result } = renderHook(() => useChat());

    await act(async () => {
      await result.current.send('B3栋有哪些故障设备？');
    });

    await waitFor(() => {
      // Should end with the assistant's terminal text bubble.
      expect(result.current.items.at(-1)?.kind).toBe('assistant');
    });

    // Display items: user → tool_call(success) → assistant.
    const items = result.current.items;
    expect(items.map((i) => i.kind)).toEqual(['user', 'tool_call', 'assistant']);
    expect(items[0]).toMatchObject({ kind: 'user', content: 'B3栋有哪些故障设备？' });
    expect(items[1]).toMatchObject({ kind: 'tool_call', status: 'success', resultCount: 1 });
    expect(items[2]).toMatchObject({ kind: 'assistant', content: expect.stringContaining('空调_008') });

    // Verify the second /api/chat call carries the canonical message history,
    // including the assistant's tool_calls turn and the role:tool result.
    expect(fetchMock).toHaveBeenCalledTimes(3);
    const secondChatCall = fetchMock.mock.calls[2];
    expect(secondChatCall[0]).toBe('/api/chat');
    const body = JSON.parse(secondChatCall[1].body as string);
    const sentMessages: ChatMessage[] = body.messages;
    expect(sentMessages.map((m) => m.role)).toEqual(['user', 'assistant', 'tool']);
    const toolMsg = sentMessages[2];
    if (toolMsg.role !== 'tool') throw new Error('expected tool message');
    expect(toolMsg.tool_call_id).toBe('call_xyz');
    // The tool content must be a stringified array of the device API result.
    expect(JSON.parse(toolMsg.content)).toEqual([
      { id: 'hvac_008', name: '空调_008', status: 'fault', floor: 5 },
    ]);
  });

  it('marks the tool card as error when the tool API fails', async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({
          role: 'assistant',
          content: null,
          tool_calls: [
            {
              id: 'call_err',
              type: 'function',
              function: {
                name: 'query_alerts',
                arguments: JSON.stringify({ buildingId: 'BX' }),
              },
            },
          ],
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({ error: 'Server error', message: 'kaboom' }, 500),
      )
      .mockResolvedValueOnce(
        jsonResponse({ role: 'assistant', content: '抱歉，查询失败了。' }),
      );

    const { result } = renderHook(() => useChat());

    await act(async () => {
      await result.current.send('看下告警');
    });

    await waitFor(() => {
      expect(result.current.items.at(-1)?.kind).toBe('assistant');
    });

    const card = result.current.items.find((i) => i.kind === 'tool_call');
    expect(card).toBeDefined();
    if (card?.kind !== 'tool_call') throw new Error('expected tool card');
    expect(card.status).toBe('error');
    expect(card.error).toContain('kaboom');
  });

  it('surfaces the network error as a chat error item when /api/chat itself fails', async () => {
    fetchMock.mockRejectedValueOnce(new Error('network down'));

    const { result } = renderHook(() => useChat());

    await act(async () => {
      await result.current.send('hi');
    });

    expect(result.current.loading).toBe(false);
    const last = result.current.items.at(-1);
    expect(last?.kind).toBe('error');
    if (last?.kind === 'error') {
      expect(last.message).toContain('network down');
    }
  });
});
