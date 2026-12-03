import { useRef, useState, type FormEvent } from 'react';
import protocol from '../../../../shared/protocol.json';
import { useRuntime } from '../../app/RuntimeProvider';
import { chainId } from '../../config/runtime';
import { formatEth, parseFare, zoneLabel } from '../../domain/rides';
import { Notice } from '../../components/Notice';
import { useWallet } from '../wallet/WalletProvider';
import { useRides } from '../rides/RidesProvider';
import { useOperations } from '../transactions/OperationsProvider';

export function BookingForm({ onWallet }: { onWallet(): void }) {
  const [origin, setOrigin] = useState(1);
  const [destination, setDestination] = useState(4);
  const [fare, setFare] = useState('0.004');
  const [error, setError] = useState<string | null>(null);
  const fareInput = useRef<HTMLInputElement>(null);
  const runtime = useRuntime();
  const wallet = useWallet();
  const data = useRides();
  const operations = useOperations();
  const windows = data.snapshot?.windows ?? protocol.defaultWindows;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    let fareWei: string;
    try { fareWei = parseFare(fare); }
    catch (error) { setError((error as Error).message); fareInput.current?.focus(); return; }
    if (!runtime.demo && (!wallet.account || wallet.walletChainId !== chainId)) { onWallet(); return; }
    operations.request({
      title: 'Seu corre está combinado?',
      description: 'Uma única transação cria sua corrida e deposita a tarifa no contrato. Confira os dados antes de aprovar.',
      details: [['Trajeto', `${zoneLabel(origin)} / ${zoneLabel(destination)}`], ['Tarifa', `${formatEth(fareWei)} ETH de teste`],
        ['Aceite / início / conclusão', `${windows.acceptWindow / 60} / ${windows.startWindow / 60} / ${windows.completionWindow / 60} min`]],
      button: 'Depositar e criar corrida',
      readOnly: runtime.demo,
      async execute() {
        if (!runtime.gateway) throw new Error('Configure uma implantação para enviar transações.');
        return runtime.gateway.create(await wallet.getSigner(), { origin, destination, fareWei });
      },
      onDone: () => { window.location.hash = 'minhas'; },
    });
  };

  return <form className="booking-form" onSubmit={submit}>
    <div className="booking-form__heading"><h2>Qual é o seu corre?</h2><span className="ticket-label">NOVA CORRIDA</span></div>
    <div className="route-inputs">
      <label>De onde você sai?<select name="origin" value={origin} onChange={(event) => setOrigin(Number(event.target.value))}>{protocol.zones.map((zone) => <option key={zone.id} value={zone.id}>{zone.label} · Zona {zone.id}</option>)}</select></label>
      <label>Onde quer chegar?<select name="destination" value={destination} onChange={(event) => setDestination(Number(event.target.value))}>{protocol.zones.map((zone) => <option key={zone.id} value={zone.id}>{zone.label} · Zona {zone.id}</option>)}</select></label>
    </div>
    {origin === destination && <p className="form-warning">Origem e destino são a mesma zona. Você pode continuar.</p>}
    <div className="fare-row"><label htmlFor="fare">Sua oferta pela corrida<div className="fare-field"><input ref={fareInput} id="fare" name="fare" value={fare} onChange={(event) => setFare(event.target.value)} inputMode="decimal" autoComplete="off" required aria-describedby="fare-note" aria-invalid={Boolean(error)} /><span>ETH</span></div></label><p id="fare-note">Valor integral ao motorista.<br />Gas é pago separadamente.</p></div>
    {error && <Notice error>{error}</Notice>}
    <button className="button full" type="submit" disabled={operations.busy || runtime.loading || Boolean(data.error) || (!runtime.demo && (!data.snapshot || runtime.deployment?.protocolSchemaVersion !== protocol.schemaVersion))}>Revisar solicitação</button>
    <p className="form-foot">4 zonas fictícias · sem localização real<br />O depósito fica no contrato até a conclusão ou reembolso.</p>
  </form>;
}
