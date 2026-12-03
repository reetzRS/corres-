import { Modal } from '../../components/Modal';
import { RouteName } from '../../components/RouteName';
import { ExplorerLink } from '../../components/ExplorerLink';
import { useRuntime } from '../../app/RuntimeProvider';
import { formatEth, isTerminal, sameAddress } from '../../domain/rides';
import { networkLabel } from '../../config/runtime';
import { useWallet } from '../wallet/WalletProvider';
import { useRides } from './RidesProvider';
import { StateBadge } from './RideList';
import { RideActions } from './RideActions';
import { Countdown } from './Countdown';

const historyLabels: Record<string, [string, string]> = {
  RideCreated: ['Oferta criada', 'Tarifa depositada na instância da corrida'],
  RideAccepted: ['Motorista associado', 'Aceite confirmado na rede'],
  RideStarted: ['Corrida iniciada', 'Início registrado pela carteira do motorista'],
  RideCompleted: ['Conclusão confirmada', 'Tarifa creditada ao motorista'],
  RideCancelled: ['Corrida cancelada', 'Tarifa creditada ao passageiro'],
  RideExpired: ['Expiração registrada', 'Tarifa creditada ao passageiro'],
  CreditWithdrawn: ['Crédito retirado', 'Transferência confirmada para o beneficiário'],
};

export function RideDetail({ address, onClose, onWallet }: { address: string | null; onClose(): void; onWallet(): void }) {
  const { snapshot } = useRides();
  const { demo } = useRuntime();
  const wallet = useWallet();
  const ride = snapshot?.rides.find((ride) => sameAddress(ride.address, address));
  return <Modal open={Boolean(address)} title="detalhe da corrida" onClose={onClose} drawer>
    {ride ? <>
      <div className="detail-top"><div className="eyebrow">BILHETE DE CORRIDA / #{ride.id}</div><StateBadge state={ride.state} /><h2>De um corre ao outro.</h2><RouteName origin={ride.origin} destination={ride.destination} /></div>
      <div className="detail-body">
        <dl className="detail-data">
          <div><dt>Tarifa integral</dt><dd className="eth-amount">{formatEth(ride.fareWei)} <small>ETH de teste</small></dd></div>
          <div><dt>{isTerminal(ride.state) ? 'Crédito disponível' : 'Prazo da etapa'}</dt><dd className="eth-amount">{isTerminal(ride.state) ? ride.creditWei === '0' ? 'Retirado' : <>{formatEth(ride.creditWei)} <small>ETH</small></> : <Countdown deadline={ride.deadline} blockTimestamp={snapshot?.blockTimestamp ?? 0} />}</dd></div>
          <div><dt>Passageiro</dt><dd><ExplorerLink value={ride.passenger} disabled={ride.example} />{sameAddress(ride.passenger, wallet.account) && ' · você'}</dd></div>
          <div><dt>Motorista</dt><dd>{ride.driver ? <><ExplorerLink value={ride.driver} disabled={ride.example} />{sameAddress(ride.driver, wallet.account) && ' · você'}</> : 'Aguardando aceite'}</dd></div>
          {ride.beneficiary && <div><dt>Beneficiário do crédito</dt><dd><ExplorerLink value={ride.beneficiary} disabled={ride.example} /></dd></div>}
        </dl>
        <h3>O caminho da corrida</h3>
        <ol className="timeline">{ride.example ? ['Oferta criada', 'Motorista associado', 'Corrida iniciada', 'Conclusão e retirada'].map((label) => <li key={label}>{label}<small>Etapa ilustrativa</small></li>) : ride.history.map((event) => <li className="is-done" key={`${event.transactionHash}-${event.logIndex}`}><strong>{historyLabels[event.name]?.[0] || event.name}</strong><small>{historyLabels[event.name]?.[1]}</small><ExplorerLink type="tx" value={event.transactionHash} label={`Registro no bloco ${event.blockNumber}`} /></li>)}</ol>
        <RideActions key={`${ride.address}-${wallet.account}-${wallet.walletChainId}-${ride.state}-${ride.deadline}`} ride={ride} onWallet={onWallet} />
        <div className="detail-contract">{demo ? 'Contrato ilustrativo · sem registro na rede' : <>Contrato da corrida · <ExplorerLink value={ride.address} /></>}<br />{demo ? 'Prévia de estados com dados de exemplo' : `Rede: ${networkLabel} · dados consultados na blockchain`}</div>
      </div>
    </> : <div className="modal__body"><h2>{snapshot ? 'Corrida não encontrada.' : 'Consultando a corrida…'}</h2><p>{snapshot ? 'Este endereço não está entre as instâncias criadas pela factory configurada.' : 'Aguarde a leitura dos eventos e do estado da rede.'}</p><button className="button" onClick={onClose}>Voltar</button></div>}
  </Modal>;
}
