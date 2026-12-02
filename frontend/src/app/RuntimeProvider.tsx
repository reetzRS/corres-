import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { loadDeployment, rpcUrl } from '../config/runtime';
import type { Deployment } from '../domain/types';
import { explainError } from '../services/errors';
import { RideGateway } from '../services/rideGateway';

interface Runtime {
  loading: boolean;
  demo: boolean;
  error: string | null;
  deployment: Deployment | null;
  gateway: RideGateway | null;
}

const Context = createContext<Runtime | null>(null);

export function RuntimeProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Omit<Runtime, 'gateway'>>({ loading: true, demo: false, error: null, deployment: null });
  useEffect(() => {
    let alive = true;
    if (new URLSearchParams(window.location.search).get('demo') === '1') {
      setState({ loading: false, demo: true, error: null, deployment: null });
      return;
    }
    loadDeployment().then((deployment) => {
      if (alive) setState({ loading: false, demo: !deployment, error: null, deployment });
    }).catch((error) => {
      if (alive) setState({ loading: false, demo: false, error: explainError(error), deployment: null });
    });
    return () => { alive = false; };
  }, []);
  const gateway = useMemo(() => state.deployment ? new RideGateway(state.deployment, rpcUrl) : null, [state.deployment]);
  return <Context.Provider value={{ ...state, gateway }}>{children}</Context.Provider>;
}

export function useRuntime() {
  const context = useContext(Context);
  if (!context) throw new Error('RuntimeProvider ausente.');
  return context;
}
