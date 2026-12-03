import protocol from '../../../../shared/protocol.json';
import { useRuntime } from '../../app/RuntimeProvider';
import { chainId } from '../../config/runtime';
import { formatEth, isTerminal, permissions, sameAddress } from '../../domain/rides';
import type { Ride, RideAction } from '../../domain/types';
import { Notice } from '../../components/Notice';
import { useWallet } from '../wallet/WalletProvider';
import { useOperations } from '../transactions/OperationsProvider';
import { useRides } from './RidesProvider';

const actions: Record<RideAction, { title: string; description: string; button: string }> = {
  accept: { title: 'Aceitar este corre?', description: 'Você será o motorista associado. A tarifa permanece reservada até a conclusão ou liquidação por outra regra.', button: 'Confirmar aceite' },
  start: { title: 'Pronto para partir?', description: 'Confirme o início pela sua carteira de motorista. A transação registra a partida e abre o prazo de conclusão.', button: 'Registrar início' },
  complete: { title: 'Chegou ao seu destino?', description: 'A confirmação credita a tarifa integral ao motorista. Ele fará uma retirada separada.', button: 'Confirmar conclusão' },
  cancel: { title: 'Cancelar esta corrida?', description: 'A tarifa integral será creditada ao passageiro para retirada. Esta operação não transfere o reembolso imediatamente.', button: 'Confirmar cancelamento' },
  expire: { title: 'Registrar a expiração?', description: 'A factory chama a corrida para validar o prazo e creditar o reembolso integral ao passageiro.', button: 'Confirmar expiração' },
  withdraw: { title: 'Retirar seu crédito?', description: 'O crédito será transferido do contrato diretamente para sua carteira. O gas é pago separadamente.', button: 'Confirmar retirada' },
};

export function RideActions({ ride, onWallet }: { ride: Ride; onWallet(): void }) {
  const runtime = useRuntime();
  const wallet = useWallet();
  const data = useRides();
  const operations = useOperations();
  const allowed = permissions(ride, wallet.account, data.snapshot?.isDriver ?? false, data.snapshot?.blockTimestamp ?? 0);
  const legacy = runtime.deployment?.protocolSchemaVersion !== protocol.schemaVersion;
  if (legacy) { allowed.start = false; allowed.accept = false; }
  const disabled = operations.busy || wallet.walletChainId !== chainId || Boolean(data.error) || !data.snapshot;

  const request = (action: RideAction) => operations.request({
    ...actions[action],
    details: [['Corrida', `#${ride.id}`], ['Tarifa', `${formatEth(ride.fareWei)} ETH de teste`]],
    async execute() {
      if (!runtime.gateway) throw new Error('Não há implantação configurada.');
      return runtime.gateway.act(await wallet.getSigner(), ride, action);
    },
  });

  if (ride.example || runtime.demo) return <Notice>Exemplo visual, sem transações ou carteira fictícia conectada. Os controles serão liberados de acordo com sua conta e o estado real da corrida quando a implantação estiver configurada.</Notice>;
  if (!wallet.account) return <Notice action={<button className="button button--secondary" onClick={onWallet}>Conectar carteira</button>}>Conecte sua carteira para consultar as ações disponíveis nesta corrida.</Notice>;
  if (wallet.walletChainId !== chainId) return <Notice action={<button className="button button--secondary" onClick={onWallet}>Ajustar rede</button>}>A carteira está em outra rede. As transações estão bloqueadas.</Notice>;

  let explanation = 'Esta etapa depende de outro participante. Acompanhe os eventos e o prazo da corrida.';
  if (allowed.expire) explanation = 'O prazo venceu no último bloco consultado. Você pode registrar a expiração, que credita o passageiro.';
  else if (allowed.accept) explanation = 'Sua carteira está habilitada. O primeiro aceite confirmado associa o motorista à corrida.';
  else if (allowed.start) explanation = 'Você é o motorista associado. Registre o início diretamente pela sua carteira, antes do prazo.';
  else if (ride.state === 'Accepted' && !legacy) explanation = 'Aguarde o motorista associado registrar o início pela própria carteira. Não há código ou autorização para enviar.';
  else if (ride.state === 'Accepted' && legacy) explanation = 'Esta corrida pertence ao contrato antigo. Para recuperar a tarifa, o motorista pode cancelar dentro do prazo; após o vencimento, qualquer carteira pode expirar a corrida.';
  else if (allowed.complete) explanation = 'Confirme somente depois de concluir o trajeto. A tarifa será creditada integralmente ao motorista.';
  else if (allowed.withdraw) explanation = 'Há crédito disponível para sua carteira. A retirada exige uma transação separada.';
  else if (ride.state === 'Open' && sameAddress(ride.passenger, wallet.account)) explanation = 'Sua oferta está aberta. Você pode cancelar dentro do prazo e retirar o reembolso depois.';
  else if (ride.state === 'Open' && legacy) explanation = 'Esta oferta pertence ao contrato antigo. Abra a versão atual para aceitar novas corridas.';
  else if (ride.state === 'Open') explanation = 'O aceite exige habilitação prévia como motorista. Consulte o administrador da demonstração.';
  else if (isTerminal(ride.state)) explanation = ride.creditWei === '0' ? 'O crédito desta corrida já foi retirado. Consulte o registro da retirada abaixo.' : 'A corrida está liquidada. Somente o beneficiário indicado pode retirar o crédito.';

  return <>
    <div className="detail-info">{explanation}</div>
    <div className="button-row detail-actions">{(Object.keys(actions) as RideAction[]).filter((action) => allowed[action]).map((action) => <button key={action} disabled={disabled} className={`button ${action === 'cancel' ? 'button--secondary' : ''}`} onClick={() => request(action)}>{action === 'accept' ? 'Aceitar corrida' : action === 'start' ? 'Iniciar corrida' : action === 'complete' ? 'Concluir corrida' : action === 'cancel' ? 'Cancelar corrida' : action === 'expire' ? 'Expirar pela factory' : 'Retirar crédito'}</button>)}</div>
  </>;
}
