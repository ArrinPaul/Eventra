import { beforeEach, describe, expect, it, vi } from 'vitest';
import { OfflineStorage, type OfflineScanItem } from './offline-ticket-verifier';

const item = (n: number): OfflineScanItem => ({ payload: `TKT-${n}:sig`, eventId: `event-${n}`, ticketNumber: `TKT-${n}`, timestamp: `t${n}` });

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('window', {});
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
  });
  for (const n of [1, 2, 3]) OfflineStorage.enqueue(item(n), 'u');
});

describe('OfflineStorage.syncQueue', () => {
  it('keeps unsent scans when the connection drops, and sends each to its own event', async () => {
    const send = vi.fn().mockResolvedValueOnce({ success: true }).mockRejectedValueOnce(new Error('offline'));
    expect(await OfflineStorage.syncQueue('u', send)).toMatchObject({ synced: 1, refused: [] });
    expect(send).toHaveBeenNthCalledWith(1, item(1));
    expect(OfflineStorage.getQueue('u')).toEqual([item(2), item(3)]);
  });

  it('drops refused scans, keeps ones to retry, and keeps scans added while syncing', async () => {
    const send = vi
      .fn()
      .mockImplementationOnce(async () => {
        OfflineStorage.enqueue(item(4), 'u');
        return { success: false, error: 'Already scanned', retry: false };
      })
      .mockResolvedValueOnce({ success: false, retry: true });
    expect(await OfflineStorage.syncQueue('u', send)).toMatchObject({ synced: 0, refused: [{ item: item(1), error: 'Already scanned' }] });
    expect(OfflineStorage.getQueue('u')).toEqual([item(2), item(3), item(4)]);
  });
});
