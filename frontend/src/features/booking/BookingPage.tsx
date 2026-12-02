import { Clock3, ShieldCheck, WalletCards } from 'lucide-react';
import { PageHeading } from '../../components/PageHeading';
import { networkLabel } from '../../config/runtime';
import { useRides } from '../rides/RidesProvider';
import { RideList } from '../rides/RideList';
import { RoutePoster } from './RoutePoster';
import { BookingForm } from './BookingForm';

export function BookingPage({ onWallet, onOpenRide }: { onWallet(): void; onOpenRide(address: string): void }) {
  const { snapshot } = useRides();
  const open = snapshot?.rides.filter((ride) => ride.state === 'Open') ?? [];
  return <>
    <PageHeading eyebrow="MOBILIDADE ENTRE PESSOAS" title="Seu trajeto. Suas regras." description="Ofereça uma tarifa, encontre seu motorista e siga seu caminho." aside={<>{networkLabel} · ETH de teste</>} />
    <section className="booking-layout" aria-label="Solicitar corrida"><RoutePoster /><BookingForm onWallet={onWallet} /></section>
    <div className="terms-row">
      <div><Clock3 /><span><strong>{(snapshot?.windows.acceptWindow ?? 300) / 60} min</strong> para um motorista aceitar</span></div>
      <div><ShieldCheck /><span><strong>Tarifa reservada</strong> no contrato da corrida</span></div>
      <div><WalletCards /><span><strong>Sem comissão.</strong> Só o gas da rede.</span></div>
    </div>
    <section aria-label="Ofertas recentes"><div className="section-heading"><h2>O movimento por aqui <small>{open.length} abertas</small></h2><a className="text-link" href="#ofertas">Explorar ofertas</a></div>
      {snapshot ? <RideList rides={open.slice(0, 3)} timestamp={snapshot.blockTimestamp} onOpen={onOpenRide} /> : <p className="loading-state" role="status">Consultando as corridas na rede…</p>}
    </section>
    <aside className="explainer-strip"><strong>Seu corre, de pessoa para pessoa.</strong><p>O passageiro propõe. O motorista aceita. O contrato cuida da tarifa.</p><a href="#ajuda">Entenda o caminho</a></aside>
  </>;
}
