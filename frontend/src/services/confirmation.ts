import { BigNumber, providers, type ContractTransaction } from 'ethers';
import { sameAddress } from '../domain/rides';

type Reader = Pick<providers.JsonRpcProvider, 'getBlockNumber' | 'getTransactionCount' | 'getBlockWithTransactions'> & {
  getTransactionReceipt(hash: string): Promise<providers.TransactionReceipt | null>;
};
type Submitted = Pick<ContractTransaction, 'hash' | 'from' | 'nonce' | 'to' | 'data' | 'value'>;

export class MonitoringError extends Error {
  constructor(message: string, readonly transactionHash: string) { super(message); }
}

/** Confirm on the fixed read RPC, so a wallet account/network change cannot strand the UI. */
export async function waitForConfirmation(provider: Reader, transaction: Submitted, fromBlock: number,
  { timeoutMs = 180_000, pollMs = 2000 } = {}): Promise<providers.TransactionReceipt> {
  const deadline = Date.now() + timeoutMs;
  let hash = transaction.hash;
  let nextBlock = fromBlock;
  while (Date.now() < deadline) {
    const receipt = await provider.getTransactionReceipt(hash);
    if (receipt) {
      if (receipt.status !== 1) throw new MonitoringError('A transação foi revertida pela rede. Atualize os dados da corrida.', hash);
      if (receipt.confirmations >= 1) return receipt;
    } else if (await provider.getTransactionCount(transaction.from, 'latest') > transaction.nonce) {
      const head = await provider.getBlockNumber();
      for (; nextBlock <= head; nextBlock++) {
        const block = await provider.getBlockWithTransactions(nextBlock);
        const replacement = block.transactions.find((item) => sameAddress(item.from, transaction.from) && item.nonce === transaction.nonce);
        if (!replacement) continue;
        if (!sameAddress(replacement.to, transaction.to) || replacement.data !== transaction.data || !BigNumber.from(replacement.value).eq(transaction.value)) {
          throw new MonitoringError('A transação foi substituída por outra operação ou cancelada na carteira.', replacement.hash);
        }
        hash = replacement.hash;
        break;
      }
    }
    await new Promise((resolve) => window.setTimeout(resolve, pollMs));
  }
  throw new MonitoringError('O acompanhamento atingiu o tempo limite. Consulte o registro na rede; a transação pode continuar pendente.', hash);
}
