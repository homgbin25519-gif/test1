import { useCallback, useRef, useState } from 'react';
import { sendChat } from '../api/chat';
import type { ChatMessage, ToolCall, ToolName } from '../types';
import { executeToolCalls } from './toolDispatcher';

export type ChatItem =
  | { kind: 'user'; id: string; content: string }
  | { kind: 'assistant'; id: string; content: string }
  | {
      kind: 'tool_call';
      id: string;
      toolCallId: string;
      toolName: ToolName;
      args: Record<string, unknown>;
      status: 'running' | 'success' | 'error';
      resultCount?: number;
      error?: string;
    }
  | { kind: 'error'; id: string; message: string };

export interface ChatHookValue {
  items: ChatItem[];
  loading: boolean;
  send: (text: string) => Promise<void>;
  reset: () => void;
}

const MAX_TOOL_HOPS = 4;

let nextLocalId = 1;
const newId = (prefix: string) => `${prefix}_${Date.now().toString(36)}_${nextLocalId++}`;

export function useChat(): ChatHookValue {
  const [items, setItems] = useState<ChatItem[]>([]);
  const [loading, setLoading] = useState(false);
  const messagesRef = useRef<ChatMessage[]>([]);
  const inFlightRef = useRef(false);

  const reset = useCallback(() => {
    if (inFlightRef.current) return;
    setItems([]);
    messagesRef.current = [];
  }, []);

  const send = useCallback(async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || inFlightRef.current) return;

    inFlightRef.current = true;
    setLoading(true);

    const userItem: ChatItem = { kind: 'user', id: newId('u'), content: trimmed };
    setItems((prev) => [...prev, userItem]);
    messagesRef.current = [...messagesRef.current, { role: 'user', content: trimmed }];

    try {
      let hops = 0;
      while (hops < MAX_TOOL_HOPS) {
        hops++;
        const reply = await sendChat(messagesRef.current);

        // Append assistant message to canonical history regardless of branch.
        const assistantMsg: ChatMessage = {
          role: 'assistant',
          content: reply.content ?? null,
          ...(reply.tool_calls ? { tool_calls: reply.tool_calls } : {}),
        };
        messagesRef.current = [...messagesRef.current, assistantMsg];

        const toolCalls: ToolCall[] | undefined = reply.tool_calls;

        if (!toolCalls || toolCalls.length === 0) {
          // Terminal text response.
          const text = reply.content ?? '(空回复)';
          setItems((prev) => [...prev, { kind: 'assistant', id: newId('a'), content: text }]);
          return;
        }

        // Render running tool-call cards.
        const cardItems: ChatItem[] = toolCalls.map((tc) => {
          let parsed: Record<string, unknown> = {};
          try {
            parsed = tc.function.arguments ? JSON.parse(tc.function.arguments) : {};
          } catch {
            parsed = {};
          }
          return {
            kind: 'tool_call',
            id: newId('t'),
            toolCallId: tc.id,
            toolName: tc.function.name,
            args: parsed,
            status: 'running',
          } satisfies ChatItem;
        });
        setItems((prev) => [...prev, ...cardItems]);

        // Execute tool calls.
        const results = await executeToolCalls(toolCalls);

        // Update card statuses + append tool-role messages to canonical history.
        setItems((prev) =>
          prev.map((item) => {
            if (item.kind !== 'tool_call') return item;
            const r = results.find((x) => x.toolCallId === item.toolCallId);
            if (!r) return item;
            return {
              ...item,
              status: r.ok ? 'success' : 'error',
              resultCount: r.resultCount,
              error: r.error,
            };
          }),
        );

        const toolMessages: ChatMessage[] = results.map((r) => ({
          role: 'tool',
          tool_call_id: r.toolCallId,
          content: JSON.stringify(r.result),
        }));
        messagesRef.current = [...messagesRef.current, ...toolMessages];

        // Loop: send the appended history back to /api/chat.
      }

      // Hit the hop limit without a terminal text — surface as an error.
      setItems((prev) => [
        ...prev,
        { kind: 'error', id: newId('e'), message: '工具调用循环超过最大次数，已中断。' },
      ]);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setItems((prev) => [
        ...prev,
        { kind: 'error', id: newId('e'), message: `请求失败：${message}` },
      ]);
    } finally {
      inFlightRef.current = false;
      setLoading(false);
    }
  }, []);

  return { items, loading, send, reset };
}
