import type { Device, DeviceDetail, DeviceStatus, DeviceType } from '../types';
import { buildQuery, request } from './client';

export interface DeviceQuery {
  buildingId?: string;
  status?: DeviceStatus;
  type?: DeviceType;
}

export const fetchDevices = (q: DeviceQuery = {}) =>
  request<Device[]>(`/api/devices${buildQuery(q)}`);

export const fetchDeviceDetail = (id: string) =>
  request<DeviceDetail>(`/api/devices/${encodeURIComponent(id)}`);
