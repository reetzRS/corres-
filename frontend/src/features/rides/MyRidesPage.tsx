import { useState } from 'react';
import { PageHeading, EmptyState } from '../../components/PageHeading';
import { useRuntime } from '../../app/RuntimeProvider';
import { formatEth, hasCredit, isTerminal, ownsRide, sameAddress, shortAddress } from '../../domain/rides';
import { useWallet } from '../wallet/WalletProvider';
import { useRides } from './RidesProvider';
import { RideList } from './RideList';

export function MyRidesPage({ onWallet, onOpenRide }: { onWallet(): void; onOpenRide(address: string): void }) {
  const [filter, setFilter] = useState('all');
  const { demo } = useRuntime();
  const { account } = useWallet();
  const { snapshot } = useRides();
  let rides = snapshot?.rides.filter((ride) => demo || ownsRide(ride, account)) ?? [];
  const credits = rides.filter((ride) => hasCredit(ride) && (demo || sameAddress(ride.beneficiary, account)));
  if (filter === 'active') rides = rides.filter((ride) => !isTerminal(ride.state));
  if (filter === 'finished') rides = rides.filter((ride) => isTerminal(ride.state));
  if (filter === 'credit') rides = credits;
  return <>
    <PageHeading eyebrow="SEU HISTÓRICO DE CAMINHOS" title="Cada corre tem uma história." description="Do primeiro aceite à retirada: acompanhe tudo por aqui." />
    {!demo && !account ? <EmptyState title="Vamos encontrar suas corridas?" action={<button className="button" onClick={onWallet}>Conectar carteira</button>}>Conecte sua carteira para consultar as corridas em que você é passageiro ou motorista.</EmptyState> : <>
      <div className="account-strip"><div><strong>{demo ? 'Exemplos de estados da corrida' : `${shortAddress(account!)} · ${snapshot?.isDriver ? 'Motorista habilitado' : 'Carteira conectada'}`}</strong><p>{demo ? 'Prévia visual · estes dados não pertencem à sua carteira.' : `${credits.length} corrida(s) com crédito disponível para retirada.`}</p></div>
        {!demo && snapshot && <div><span className="balance">{formatEth(snapshot.balanceWei)} ETH</span><p>Saldo da carteira na rede de teste</p></div>}
        {!demo && <button className="button button--secondary" onClick={onWallet}>Minha carteira</button>}
      </div>
      <div className="filters"><div className="filter-group" role="group" aria-label="Filtrar minhas corridas">{[['all', 'Todas'], ['active', 'Em aberto'], ['finished', 'Finalizadas'], ['credit', 'Créditos a retirar']].map(([id, label]) => <button key={id} className={`chip ${filter === id ? 'is-active' : ''}`} aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</button>)}</div><a className="text-link" href="#pedir">Pedir uma nova corrida</a></div>
      {snapshot ? <RideList rides={rides} timestamp={snapshot.blockTimestamp} onOpen={onOpenRide} account={account} showState /> : <p role="status">Consultando suas corridas…</p>}
      <p className="help-note">Crédito disponível no contrato e saldo na carteira são coisas diferentes. Abra uma corrida finalizada para retirar o pagamento ou reembolso.</p>
    </>}
  </>;
}
