import { useState } from 'react';
import { PageHeading } from '../../components/PageHeading';
import { compareFares, permissions } from '../../domain/rides';
import { useRuntime } from '../../app/RuntimeProvider';
import { useWallet } from '../wallet/WalletProvider';
import { useRides } from './RidesProvider';
import { RideList } from './RideList';

export function OffersPage({ onWallet, onOpenRide }: { onWallet(): void; onOpenRide(address: string): void }) {
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState('recent');
  const { demo } = useRuntime();
  const { account } = useWallet();
  const { snapshot } = useRides();
  let rides = snapshot?.rides.filter((ride) => ride.state === 'Open') ?? [];
  if (filter === 'eligible') rides = rides.filter((ride) => permissions(ride, account, snapshot?.isDriver ?? false, snapshot?.blockTimestamp ?? 0).accept);
  if (filter === 'ending') rides = rides.filter((ride) => ride.deadline > (snapshot?.blockTimestamp ?? 0) && ride.deadline - (snapshot?.blockTimestamp ?? 0) <= 240);
  rides.sort(sort === 'fare' ? compareFares : sort === 'deadline' ? (a, b) => a.deadline - b.deadline : (a, b) => b.id - a.id);
  return <>
    <PageHeading eyebrow="PAINEL DE PARTIDAS" title="Um caminho para o seu próximo corre." description="Escolha uma oferta e confira os detalhes antes de aceitar." />
    <div className="account-strip"><div><strong>{!demo && snapshot?.isDriver ? 'Você está habilitado para dirigir.' : 'As ofertas são abertas para consulta.'}</strong><p>{demo ? 'Exemplos visuais. Nenhuma transação está disponível nesta prévia.' : 'O aceite exige uma carteira habilitada, diferente da carteira do passageiro.'}</p></div><button className="button button--secondary" onClick={onWallet}>{account ? 'Minha carteira' : 'Conectar carteira'}</button></div>
    <div className="filters"><div className="filter-group" role="group" aria-label="Filtrar ofertas">{[['all', 'Todas as ofertas'], ['eligible', 'Posso aceitar'], ['ending', 'Encerrando em breve']].map(([id, label]) => <button key={id} className={`chip ${filter === id ? 'is-active' : ''}`} aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</button>)}</div>
      <label className="sort-label"><span className="sr-only">Ordenar ofertas</span><select value={sort} onChange={(event) => setSort(event.target.value)}><option value="recent">Mais recentes</option><option value="fare">Maior tarifa</option><option value="deadline">Menor prazo</option></select></label>
    </div>
    <div className="section-heading"><h2>Ofertas de corrida <small>{rides.length} disponíveis</small></h2></div>
    {snapshot ? <RideList rides={rides} timestamp={snapshot.blockTimestamp} onOpen={onOpenRide} account={account} /> : <p role="status">Consultando ofertas…</p>}
    <p className="help-note">O primeiro aceite confirmado associa um único motorista. Uma oferta vencida continua aberta até a confirmação da expiração.</p>
  </>;
}
