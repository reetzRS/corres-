import type { BrowserContext } from '@playwright/test';

export const rpcUrl = 'http://127.0.0.1:18545';

export async function rpc(method: string, params: unknown[] = []) {
  const response = await fetch(rpcUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
  const result = await response.json();
  if (result.error) throw new Error(result.error.message);
  return result.result;
}

/** Test-only EIP-1193 adapter to unlocked accounts on the isolated development chain. */
export async function installWallet(context: BrowserContext, index: number) {
  const accounts: string[] = await rpc('eth_accounts');
  await context.addInitScript(({ endpoint, accounts, index }) => {
    let selected = accounts[Number(window.sessionStorage.getItem('test-account') ?? index)];
    let authorized = window.sessionStorage.getItem('test-authorized') === 'yes';
    let chainId = '0x7a69';
    const listeners = new Map<string, ((...args: unknown[]) => void)[]>();
    const emit = (event: string, value: unknown) => listeners.get(event)?.forEach((listener) => listener(value));
    const ethereum = {
      on(event: string, listener: (...args: unknown[]) => void) { listeners.set(event, [...(listeners.get(event) || []), listener]); },
      removeListener(event: string, listener: (...args: unknown[]) => void) { listeners.set(event, (listeners.get(event) || []).filter((item) => item !== listener)); },
      async request({ method, params = [] }: { method: string; params?: unknown[] }): Promise<unknown> {
        if (method === 'eth_accounts') return authorized ? [selected] : [];
        if (method === 'eth_requestAccounts') { authorized = true; window.sessionStorage.setItem('test-authorized', 'yes'); return [selected]; }
        if (method === 'eth_chainId') return chainId;
        if (method === 'wallet_switchEthereumChain') { chainId = (params[0] as { chainId: string }).chainId; emit('chainChanged', chainId); return null; }
        const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
        const result = await response.json();
        if (result.error) throw Object.assign(new Error(result.error.message), { code: result.error.code });
        return result.result;
      },
    };
    Object.assign(window, { ethereum, __testWallet: {
      select(next: number) { selected = accounts[next]; authorized = true; window.sessionStorage.setItem('test-account', String(next)); window.sessionStorage.setItem('test-authorized', 'yes'); emit('accountsChanged', [selected]); },
      network(next: string) { chainId = next; emit('chainChanged', next); },
    } });
  }, { endpoint: rpcUrl, accounts, index });
}
