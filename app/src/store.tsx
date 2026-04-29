import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import type { DeviceStatus, DeviceType } from './types';

export type RouteKey = 'dashboard' | 'work_orders';

interface AppStore {
  route: RouteKey;
  setRoute: (r: RouteKey) => void;

  buildingId: string | null;
  setBuildingId: (id: string | null) => void;

  statusFilter: DeviceStatus | 'all';
  setStatusFilter: (s: DeviceStatus | 'all') => void;

  typeFilter: DeviceType | 'all';
  setTypeFilter: (t: DeviceType | 'all') => void;

  assistantOpen: boolean;
  setAssistantOpen: (open: boolean) => void;
  toggleAssistant: () => void;
}

const StoreContext = createContext<AppStore | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [route, setRoute] = useState<RouteKey>('dashboard');
  const [buildingId, setBuildingId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<DeviceStatus | 'all'>('all');
  const [typeFilter, setTypeFilter] = useState<DeviceType | 'all'>('all');
  const [assistantOpen, setAssistantOpen] = useState(true);

  const value = useMemo<AppStore>(
    () => ({
      route,
      setRoute,
      buildingId,
      setBuildingId,
      statusFilter,
      setStatusFilter,
      typeFilter,
      setTypeFilter,
      assistantOpen,
      setAssistantOpen,
      toggleAssistant: () => setAssistantOpen((v) => !v),
    }),
    [route, buildingId, statusFilter, typeFilter, assistantOpen],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): AppStore {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used within StoreProvider');
  return ctx;
}
