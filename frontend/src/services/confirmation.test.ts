import { describe, expect, it, vi } from 'vitest';
import { BigNumber, type providers } from 'ethers';
import { MonitoringError, waitForConfirmation } from './confirmation';

const transaction = {
  hash: `0x${'1'.repeat(64)}`, from: `0x${'1'.repeat(40)}`, to: `0x${'2'.repeat(40)}`,
  nonce: 3, data: '0x1234', value: BigNumber.from(10),
};
type Reader = Parameters<typeof waitForConfirmation>[0];
type FullBlock = Awaited<ReturnType<Reader['getBlockWithTransactions']>>;
const receipt = (hash = transaction.hash, status = 1) => ({ transactionHash: hash, status, confirmations: 1 } as providers.TransactionReceipt);
function reader() {
  return {
    getTransactionReceipt: vi.fn<Reader['getTransactionReceipt']>().mockResolvedValue(receipt()),
    getTransactionCount: vi.fn<Reader['getTransactionCount']>().mockResolvedValue(4),
    getBlockNumber: vi.fn<Reader['getBlockNumber']>().mockResolvedValue(12),
    getBlockWithTransactions: vi.fn<Reader['getBlockWithTransactions']>(),
  };
}

describe('Fixed-network transaction confirmation', () => {
  it('confirms through the read RPC without depending on the wallet provider', async () => {
    const provider = reader();
    expect((await waitForConfirmation(provider, transaction, 12)).transactionHash).toBe(transaction.hash);
    expect(provider.getTransactionReceipt).toHaveBeenCalledWith(transaction.hash);
  });
  it('follows a repriced transaction with the same operation and nonce', async () => {
    const provider = reader();
    const hash = `0x${'3'.repeat(64)}`;
    provider.getTransactionReceipt.mockResolvedValueOnce(null).mockResolvedValueOnce(receipt(hash));
    provider.getBlockWithTransactions.mockResolvedValue({ transactions: [{ ...transaction, hash }] } as FullBlock);
    expect((await waitForConfirmation(provider, transaction, 12, { pollMs: 0 })).transactionHash).toBe(hash);
  });
  it('reports cancellation or a replacement with different calldata without retrying the write', async () => {
    const provider = reader();
    const hash = `0x${'4'.repeat(64)}`;
    provider.getTransactionReceipt.mockResolvedValue(null);
    provider.getBlockWithTransactions.mockResolvedValue({ transactions: [{ ...transaction, hash, data: '0x' }] } as FullBlock);
    await expect(waitForConfirmation(provider, transaction, 12)).rejects.toMatchObject({ transactionHash: hash, message: expect.stringContaining('substituída') });
  });
  it('distinguishes a reverted receipt from a successful confirmation', async () => {
    const provider = reader();
    provider.getTransactionReceipt.mockResolvedValue(receipt(transaction.hash, 0));
    await expect(waitForConfirmation(provider, transaction, 12)).rejects.toBeInstanceOf(MonitoringError);
  });
});
