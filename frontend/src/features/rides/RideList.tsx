import { formatEth, isTerminal, sameAddress, stateLabels } from '../../domain/rides';
import type { Ride, RideState } from '../../domain/types';
import { RouteName } from '../../components/RouteName';
import { EmptyState } from '../../components/PageHeading';
import { Countdown } from './Countdown';

export function StateBadge({ state }: { state: RideState }) {
  return <span className={`state-badge state-badge--${state.toLowerCase()}`}>{stateLabels[state]}</span>;
}

export function RideList({ rides, timestamp, onOpen, account = null, showState = false }: {
  rides: Ride[]; timestamp: number; onOpen(address: string): void; account?: string | null; showState?: boolean;
}) {
  if (!rides.length) return <EmptyState title="Nenhum corre por aqui.">Novas corridas aparecerão nesta lista. Experimente outro filtro ou peça uma corrida.</EmptyState>;
  return <div className="ride-list">{rides.map((ride) => <article className="ride-row" key={ride.address} data-testid="ride-row">
    <div className="ride-row__number" aria-label={`Corrida ${ride.id}`}>{String(ride.id).slice(-2).padStart(2, '0')}</div>
    <div className="ride-row__route"><RouteName origin={ride.origin} destination={ride.destination} />
      <div className="metadata">#{ride.id} · {ride.example ? 'Exemplo visual' : sameAddress(ride.passenger, account) ? 'Você é passageiro' : sameAddress(ride.driver, account) ? 'Você é motorista' : 'Zonas fictícias · tarifa do passageiro'}</div>
    </div>
    <div className="ride-row__state">{showState || isTerminal(ride.state) ? <StateBadge state={ride.state} /> : <><Countdown deadline={ride.deadline} blockTimestamp={timestamp} /><small>para aceitar</small></>}</div>
    <div className="eth-amount">{formatEth(ride.fareWei)} <small>ETH</small></div>
    <button className="button button--secondary button--small" aria-label={`Ver corrida ${ride.id}`} onClick={() => onOpen(ride.address)}>Ver corrida</button>
  </article>)}</div>;
}
