import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DeviceAlertPanel } from '../src/components/DeviceAlertPanel';

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function alertsResponse(items: unknown[]): Response {
  return new Response(JSON.stringify(items), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

const sampleB1 = [
  {
    id: 'a1',
    deviceId: 'd1',
    deviceName: '电梯_001',
    level: 'warning',
    message: '门故障',
    timestamp: '2026-04-15T14:30:00Z',
    acknowledged: false,
  },
];

const sampleB2 = [
  {
    id: 'a2',
    deviceId: 'd2',
    deviceName: '空调_002',
    level: 'critical',
    message: '高温告警',
    timestamp: '2026-04-15T15:00:00Z',
    acknowledged: false,
  },
];

describe('DeviceAlertPanel (post-bug-fix)', () => {
  it('refetches when buildingId changes (bug 1: stale closure fixed)', async () => {
    fetchMock.mockResolvedValueOnce(alertsResponse(sampleB1));

    const { rerender } = render(<DeviceAlertPanel buildingId="B1" />);

    await waitFor(() => {
      expect(screen.getByText('电梯_001')).toBeInTheDocument();
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe('/api/alerts?buildingId=B1');

    fetchMock.mockResolvedValueOnce(alertsResponse(sampleB2));
    rerender(<DeviceAlertPanel buildingId="B2" />);

    await waitFor(() => {
      expect(screen.getByText('空调_002')).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][0]).toBe('/api/alerts?buildingId=B2');
  });

  it('updates UI immutably when an alert is acknowledged (bug 3: no in-place mutation)', async () => {
    fetchMock.mockResolvedValueOnce(alertsResponse(sampleB1));

    render(<DeviceAlertPanel buildingId="B1" />);
    await waitFor(() => screen.getByText('电梯_001'));

    // The "确认" button should be visible because the alert starts unacknowledged.
    const ackButton = await screen.findByRole('button', { name: '确认' });
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ id: 'a1', acknowledged: true }), { status: 200 }),
    );

    await act(async () => {
      await userEvent.click(ackButton);
    });

    // After ack succeeds, the row must re-render: the button disappears.
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: '确认' })).not.toBeInTheDocument();
    });
  });

  it('clears the auto-refresh interval on unmount (bug 2: cleanup added)', async () => {
    vi.useFakeTimers();
    // Each fetch consumes the Response body, so return a fresh Response per call.
    fetchMock.mockImplementation(() => Promise.resolve(alertsResponse(sampleB1)));

    const { unmount } = render(<DeviceAlertPanel buildingId="B1" />);

    // Initial fetch from useEffect.
    await act(async () => {
      await Promise.resolve();
    });

    const baselineCalls = fetchMock.mock.calls.length;

    // Enable auto-refresh.
    const checkbox = screen.getByRole('checkbox');
    await act(async () => {
      checkbox.click();
    });

    // Advance the timer once — interval should fire one fetch.
    await act(async () => {
      vi.advanceTimersByTime(5000);
    });
    const afterOneTick = fetchMock.mock.calls.length;
    expect(afterOneTick).toBeGreaterThan(baselineCalls);

    unmount();

    // After unmount, advancing time must not produce additional fetches.
    const beforeUnmountTick = fetchMock.mock.calls.length;
    await act(async () => {
      vi.advanceTimersByTime(20_000);
    });
    expect(fetchMock.mock.calls.length).toBe(beforeUnmountTick);

    vi.useRealTimers();
  });
});
