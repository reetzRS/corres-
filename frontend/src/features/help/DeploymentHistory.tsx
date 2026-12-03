import { useEffect, useState } from 'react';
import { useRuntime } from '../../app/RuntimeProvider';
import { parseDeployment } from '../../config/runtime';
import type { Deployment } from '../../domain/types';
import { shortAddress } from '../../domain/rides';

/** Archived manifests keep old rides and credits reachable after a factory change. */
export function DeploymentHistory() {
  const { deployment, demo } = useRuntime();
  const [history, setHistory] = useState<Deployment[]>([]);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (demo) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch(`${import.meta.env.BASE_URL}deployment-history.json`, { cache: 'no-store', signal: controller.signal });
        if (!response.ok) throw new Error('Histórico indisponível.');
        const data: unknown = await response.json();
        if (!Array.isArray(data)) throw new Error('Histórico inválido.');
        const entries = data.map(parseDeployment).filter((entry): entry is Deployment => entry !== null);
        if (!controller.signal.aborted) setHistory(entries);
      } catch {
        if (!controller.signal.aborted) setError(true);
      }
    })();
    return () => controller.abort();
  }, [demo]);
  const previous = history.filter((entry) => entry.factoryAddress.toLowerCase() !== deployment?.factoryAddress.toLowerCase());
  if (demo || (!error && previous.length === 0)) return null;
  return <section className="help-note" aria-label="Corridas de contratos anteriores">
    <h2>Corridas de contratos anteriores</h2>
    <p>Uma nova versão não transfere corridas nem créditos. Abra o contrato em que você participou para consultar o histórico, cancelar ou expirar uma corrida e retirar o saldo disponível.</p>
    {error ? <p role="alert">Não foi possível carregar os contratos anteriores. Recarregue a página para tentar novamente.</p> : <ul>{previous.map((entry) => <li key={entry.factoryAddress}><a className="text-link" href={`${import.meta.env.BASE_URL}?factory=${entry.factoryAddress}#minhas`}>Consultar contrato {shortAddress(entry.factoryAddress)}</a></li>)}</ul>}
  </section>;
}
