import { STATUS_LABELS, type DeviceStatus } from '../types';

export function StatusPill({ status }: { status: DeviceStatus }) {
  return <span className={`status-pill ${status}`}>{STATUS_LABELS[status]}</span>;
}
