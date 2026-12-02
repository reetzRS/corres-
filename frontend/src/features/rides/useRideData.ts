import { useCallback, useEffect, useRef, useState } from 'react';
import type { RideSnapshot } from '../../domain/types';
import { explainError } from '../../services/errors';
import type { RideGateway } from '../../services/rideGateway';

/** One serialized refresh queue per subscription; obsolete account reads never reach React. */
export function useRideData(gateway: RideGateway | null, account: string | null) {
  const [snapshot, setSnapshot] = useState<RideSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const requestRef = useRef<() => Promise<void>>(async () => {});

  useEffect(() => {
    if (!gateway) return;
    let alive = true;
    let current: Promise<void> | null = null;
    let queued = false;
    setError(null);
    const request = async (): Promise<void> => {
      if (current) { queued = true; return current; }
      setSyncing(true);
      current = (async () => {
        try {
          const data = await gateway.snapshot(account);
          if (alive) { setSnapshot(data); setError(null); }
        } catch (error) { if (alive) setError(explainError(error)); }
        finally {
          current = null;
          if (alive) {
            setSyncing(false);
            if (queued) { queued = false; void request(); }
          }
        }
      })();
      return current;
    };
    requestRef.current = request;
    void request();
    const stop = gateway.watch(() => { void request(); });
    return () => { alive = false; stop(); requestRef.current = async () => {}; };
  }, [gateway, account]);

  const refresh = useCallback(() => requestRef.current(), []);
  return { snapshot: snapshot?.account === account ? snapshot : null, error, syncing, refresh };
}
