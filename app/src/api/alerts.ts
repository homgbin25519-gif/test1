import type { Alert, AlertLevel } from '../types';
import { buildQuery, request } from './client';

export interface AlertQuery {
  buildingId?: string;
  level?: AlertLevel;
  acknowledged?: boolean;
}

export const fetchAlerts = (q: AlertQuery = {}) =>
  request<Alert[]>(`/api/alerts${buildQuery(q)}`);

export const acknowledgeAlert = (id: string) =>
  request<{ id: string; acknowledged: true }>(`/api/alerts/${encodeURIComponent(id)}/ack`, {
    method: 'POST',
  });
