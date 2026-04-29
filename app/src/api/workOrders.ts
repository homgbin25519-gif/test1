import type { CreateWorkOrderInput, WorkOrder, WorkOrderStatus } from '../types';
import { buildQuery, request } from './client';

export const fetchWorkOrders = (status?: WorkOrderStatus) =>
  request<WorkOrder[]>(`/api/work-orders${buildQuery({ status })}`);

export const createWorkOrder = (input: CreateWorkOrderInput) =>
  request<WorkOrder>(`/api/work-orders`, {
    method: 'POST',
    body: JSON.stringify(input),
  });

export const updateWorkOrderStatus = (id: string, status: WorkOrderStatus) =>
  request<WorkOrder>(`/api/work-orders/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
