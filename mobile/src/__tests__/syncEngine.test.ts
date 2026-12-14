import { runSync } from '../sync/syncEngine';
import * as repo from '../db/repo';
import { request, ApiError } from '../lib/api';
import type { Transaction } from '../types';

// The sync engine is tested without a real database or server: both are mocked,
// so we can check exactly what it sends and in what order it updates local data.
jest.mock('../db/repo');
jest.mock('../lib/api', () => {
  const actual = jest.requireActual('../lib/api');
  return { ...actual, request: jest.fn() };
});
jest.mock('../sync/realtime', () => ({ getSocketId: () => 'socket-123' }));

const mockRepo = repo as jest.Mocked<typeof repo>;
const mockRequest = request as jest.MockedFunction<typeof request>;

const dirtyTx: Transaction = {
  id: 'a1', type: 'expense', amount: 99, category: 'Food', note: 'offline lunch',
  date: 1, createdAt: 1, updatedAt: 5, deleted: false,
};
const remoteTx: Transaction = { ...dirtyTx, id: 'b2', note: 'from web', updatedAt: 7 };

beforeEach(() => {
  jest.resetAllMocks();
  mockRepo.getDirty.mockResolvedValue({ transactions: [dirtyTx], budgets: [] });
  mockRepo.getMeta.mockResolvedValue('1000');
  mockRequest.mockResolvedValue({ timestamp: 2000, changes: { transactions: [remoteTx], budgets: [] } });
});

it('pushes dirty rows, marks them clean, applies pulled changes and saves the timestamp', async () => {
  const ts = await runSync('token-abc');

  expect(ts).toBe(2000);
  expect(mockRequest).toHaveBeenCalledWith('/sync', expect.objectContaining({
    method: 'POST',
    token: 'token-abc',
    headers: { 'x-socket-id': 'socket-123' },
    body: {
      lastPulledAt: 1000,
      changes: { transactions: [dirtyTx], budgets: [] },
    },
  }));
  expect(mockRepo.markClean).toHaveBeenCalledWith('transactions', [dirtyTx]);
  expect(mockRepo.applyRemote).toHaveBeenCalledWith([remoteTx], []);
  expect(mockRepo.setMeta).toHaveBeenCalledWith('lastPulledAt', '2000');

  // Order matters: clean the pushed rows before merging pulled ones.
  const cleanOrder = mockRepo.markClean.mock.invocationCallOrder[0];
  const applyOrder = mockRepo.applyRemote.mock.invocationCallOrder[0];
  expect(cleanOrder).toBeLessThan(applyOrder);
});

it('sends lastPulledAt = null on the very first sync', async () => {
  mockRepo.getMeta.mockResolvedValue(null);
  await runSync('t');
  expect(mockRequest.mock.calls[0][1]?.body).toMatchObject({ lastPulledAt: null });
});

it('keeps rows dirty when the request fails, so nothing is lost', async () => {
  mockRequest.mockRejectedValue(new ApiError(0, 'offline'));
  await expect(runSync('t')).rejects.toThrow('offline');
  expect(mockRepo.markClean).not.toHaveBeenCalled();
  expect(mockRepo.setMeta).not.toHaveBeenCalled();
});

it('runs one sync at a time and queues exactly one extra round', async () => {
  let release!: () => void;
  mockRequest.mockImplementationOnce(
    () => new Promise((resolve) => { release = () => resolve({ timestamp: 1, changes: { transactions: [], budgets: [] } }); }),
  );

  const first = runSync('t');
  const second = runSync('t'); // requested while the first is still running
  const third = runSync('t');
  expect(second).toBe(first);
  expect(third).toBe(first);

  await new Promise<void>((r) => setImmediate(() => r()));
  release();
  await first;

  // 1 original round + 1 queued round, not 3.
  expect(mockRequest).toHaveBeenCalledTimes(2);
});
