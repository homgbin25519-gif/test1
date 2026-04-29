import type { ChatMessage, ChatResponse } from '../types';
import { request } from './client';

export const sendChat = (messages: ChatMessage[]) =>
  request<ChatResponse>('/api/chat', {
    method: 'POST',
    body: JSON.stringify({ messages }),
  });
