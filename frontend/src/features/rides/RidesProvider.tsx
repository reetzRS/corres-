import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useRuntime } from '../../app/RuntimeProvider';
import { exampleSnapshot } from '../../config/examples';
import { useWallet } from '../wallet/WalletProvider';
import { useRideData } from './useRideData';
import type { RideSnapshot } from '../../domain/types';

interface RidesData { snapshot: RideSnapshot | null; error: string | null; syncing: boolean; refresh(): Promise<void> }
const Context = createContext<RidesData | null>(null);

export function RidesProvider({ children }: { children: ReactNode }) {
  const runtime = useRuntime();
  const wallet = useWallet();
  const data = useRideData(runtime.gateway, wallet.account);
  const examples = useMemo(exampleSnapshot, []);
  return <Context.Provider value={runtime.demo ? { snapshot: examples, error: null, syncing: false, refresh: async () => {} } : data}>{children}</Context.Provider>;
}

export function useRides() {
  const context = useContext(Context);
  if (!context) throw new Error('RidesProvider ausente.');
  return context;
}
