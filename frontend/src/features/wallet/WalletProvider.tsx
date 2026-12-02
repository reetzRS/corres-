import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { providers, utils } from 'ethers';
import { chainId, explorerUrl, networkLabel, rpcUrl } from '../../config/runtime';
import { sameAddress } from '../../domain/rides';
import { errorCode, explainError } from '../../services/errors';
import { useRuntime } from '../../app/RuntimeProvider';

interface Wallet {
  account: string | null;
  walletChainId: number | null;
  connecting: boolean;
  error: string | null;
  connect(): Promise<void>;
  disconnect(): void;
  switchNetwork(): Promise<void>;
  getSigner(): Promise<providers.JsonRpcSigner>;
  clearError(): void;
}
const Context = createContext<Wallet | null>(null);

export function WalletProvider({ children }: { children: ReactNode }) {
  const { demo, loading } = useRuntime();
  const [account, setAccount] = useState<string | null>(null);
  const [walletChainId, setChain] = useState<number | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sync = useCallback(async () => {
    const provider = window.ethereum;
    if (!provider) return;
    const [accounts, chain] = await Promise.all([provider.request({ method: 'eth_accounts' }), provider.request({ method: 'eth_chainId' })]);
    setAccount(Array.isArray(accounts) && utils.isAddress(accounts[0]) ? utils.getAddress(accounts[0]) : null);
    setChain(typeof chain === 'string' ? Number.parseInt(chain, 16) : null);
  }, []);

  useEffect(() => {
    const provider = window.ethereum;
    if (!provider || demo || loading) return;
    const change = () => { void sync().catch(() => { setAccount(null); setChain(null); }); };
    change();
    provider.on?.('accountsChanged', change);
    provider.on?.('chainChanged', change);
    return () => {
      provider.removeListener?.('accountsChanged', change);
      provider.removeListener?.('chainChanged', change);
    };
  }, [sync, demo, loading]);

  const connect = useCallback(async () => {
    setError(null);
    if (!window.ethereum) { setError('Instale uma carteira compatível com Ethereum, como MetaMask, e recarregue esta página.'); return; }
    setConnecting(true);
    try {
      await window.ethereum.request({ method: 'eth_requestAccounts' });
      await sync();
    } catch (error) { setError(explainError(error)); }
    finally { setConnecting(false); }
  }, [sync]);

  const switchNetwork = useCallback(async () => {
    if (!window.ethereum) return;
    setError(null);
    const hexChain = utils.hexValue(chainId);
    try {
      try {
        await window.ethereum.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: hexChain }] });
      } catch (error) {
        if (errorCode(error) !== 4902) throw error;
        await window.ethereum.request({ method: 'wallet_addEthereumChain', params: [{
          chainId: hexChain, chainName: networkLabel, rpcUrls: [rpcUrl],
          nativeCurrency: { name: 'ETH', symbol: 'ETH', decimals: 18 },
          ...(explorerUrl ? { blockExplorerUrls: [explorerUrl] } : {}),
        }] });
        await window.ethereum.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: hexChain }] });
      }
      await sync();
    } catch (error) { setError(explainError(error)); }
  }, [sync]);

  const getSigner = useCallback(async () => {
    if (!window.ethereum || !account) throw new Error('Conecte sua carteira para continuar.');
    const provider = new providers.Web3Provider(window.ethereum as providers.ExternalProvider, 'any');
    if ((await provider.getNetwork()).chainId !== chainId) throw new Error(`Selecione ${networkLabel} na carteira antes de continuar.`);
    const signer = provider.getSigner();
    if (!sameAddress(await signer.getAddress(), account)) throw new Error('A conta da carteira mudou. Atualize os dados e revise a operação.');
    return signer;
  }, [account]);

  return <Context.Provider value={{ account, walletChainId, connecting, error, connect, switchNetwork, getSigner,
    disconnect: () => { setAccount(null); setChain(null); setError(null); }, clearError: () => setError(null) }}>{children}</Context.Provider>;
}

export function useWallet() {
  const context = useContext(Context);
  if (!context) throw new Error('WalletProvider ausente.');
  return context;
}
