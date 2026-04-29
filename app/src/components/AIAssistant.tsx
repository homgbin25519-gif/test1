import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Button, Input, Tooltip } from 'antd';
import { ClearOutlined, SendOutlined } from '@ant-design/icons';
import { useQueryClient } from '@tanstack/react-query';
import { useChat, type ChatItem } from '../chat/useChat';
import { TOOL_LABELS } from '../chat/toolDispatcher';

const SUGGESTIONS = [
  'B3栋有哪些故障设备？',
  '查看 B1 栋的告警',
  '给 elevator_002 创建一个高优先级维修工单，描述：门反复卡住',
];

export function AIAssistant() {
  const { items, loading, send, reset } = useChat();
  const [text, setText] = useState('');
  const listRef = useRef<HTMLDivElement>(null);
  const qc = useQueryClient();

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [items.length, loading]);

  // After any successful tool run, refresh related caches so the rest of the app
  // reflects new state (e.g. an AI-created work order shows up in the list).
  useEffect(() => {
    const last = items[items.length - 1];
    if (last && last.kind === 'tool_call' && last.status === 'success') {
      if (last.toolName === 'create_work_order') {
        qc.invalidateQueries({ queryKey: ['workOrders'] });
      }
    }
  }, [items, qc]);

  const submit = async () => {
    const value = text;
    setText('');
    await send(value);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void submit();
    }
  };

  return (
    <>
      <div className="assistant-header">
        <span>🤖 AI 助手</span>
        <Tooltip title="清空对话">
          <Button
            size="small"
            icon={<ClearOutlined />}
            onClick={reset}
            disabled={loading || items.length === 0}
          />
        </Tooltip>
      </div>

      <div className="chat-list" ref={listRef}>
        {items.length === 0 && (
          <div className="chat-empty">
            <div>你好！我可以帮你：</div>
            <div style={{ marginTop: 8 }}>· 查询设备状态</div>
            <div>· 查看告警信息</div>
            <div>· 创建维修工单</div>
            <div className="examples">
              {SUGGESTIONS.map((q) => (
                <button key={q} onClick={() => send(q)} disabled={loading}>
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}
        {items.map((item) => (
          <ChatBubble key={item.id} item={item} />
        ))}
        {loading && (
          <div className="chat-bubble assistant" style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <span className="spin-dot" />
            <span className="muted">思考中…</span>
          </div>
        )}
      </div>

      <div className="chat-input-area">
        <Input.TextArea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="请输入问题…  Enter 发送，Shift+Enter 换行"
          autoSize={{ minRows: 2, maxRows: 4 }}
          disabled={loading}
        />
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
          <Button
            type="primary"
            icon={<SendOutlined />}
            onClick={submit}
            loading={loading}
            disabled={!text.trim()}
          >
            发送
          </Button>
        </div>
      </div>
    </>
  );
}

function ChatBubble({ item }: { item: ChatItem }) {
  switch (item.kind) {
    case 'user':
      return <div className="chat-bubble user">{item.content}</div>;
    case 'assistant':
      return <div className="chat-bubble assistant">{item.content}</div>;
    case 'error':
      return <div className="chat-bubble error">{item.message}</div>;
    case 'tool_call':
      return (
        <div className={`chat-tool-card ${item.status}`}>
          <div className="tool-name">
            🔧 {TOOL_LABELS[item.toolName]} <span className="muted">({item.toolName})</span>
          </div>
          <pre>{JSON.stringify(item.args, null, 2)}</pre>
          <div className="tool-status">
            {item.status === 'running' && (
              <>
                <span className="spin-dot" />
                <span>执行中…</span>
              </>
            )}
            {item.status === 'success' && (
              <span>✅ 返回 {item.resultCount ?? 0} 条结果</span>
            )}
            {item.status === 'error' && <span>❌ 失败：{item.error}</span>}
          </div>
        </div>
      );
  }
}
