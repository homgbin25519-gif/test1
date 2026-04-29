import type { Building } from '../types';
import { request } from './client';

export const fetchBuildings = () => request<Building[]>('/api/buildings');
