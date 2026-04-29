import { describe, expect, it } from 'vitest';
import { NEXT_STATUS, type WorkOrderStatus } from '../src/types';

describe('work order state machine', () => {
  it('progresses through pending → assigned → in_progress → completed in one direction', () => {
    expect(NEXT_STATUS.pending).toBe('assigned');
    expect(NEXT_STATUS.assigned).toBe('in_progress');
    expect(NEXT_STATUS.in_progress).toBe('completed');
    expect(NEXT_STATUS.completed).toBeNull();
  });

  it('forms a strictly forward chain (no cycles, no skips)', () => {
    const path: WorkOrderStatus[] = [];
    let cursor: WorkOrderStatus | null = 'pending';
    while (cursor) {
      path.push(cursor);
      cursor = NEXT_STATUS[cursor];
    }
    expect(path).toEqual(['pending', 'assigned', 'in_progress', 'completed']);
  });
});
