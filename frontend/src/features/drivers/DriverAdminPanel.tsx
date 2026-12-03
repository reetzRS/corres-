import { useState, type FormEvent } from 'react';
import { useRuntime } from '../../app/RuntimeProvider';
import { Notice } from '../../components/Notice';
import { ExplorerLink } from '../../components/ExplorerLink';
import { normalizeDriverAddress } from '../../domain/drivers';
import { sameAddress } from '../../domain/rides';
import { chainId } from '../../config/runtime';
import { explainError } from '../../services/errors';
import { useWallet } from '../wallet/WalletProvider';
import { useOperations } from '../transactions/OperationsProvider';
import { useRides } from '../rides/RidesProvider';

/** Uses the existing setDriver function; no backend credentials or new factory required. */
export function DriverAdminPanel() {
  const runtime = useRuntime();
  const wallet = useWallet();
  const { snapshot, error: readError } = useRides();
  const operations = useOperations();
  const [address, setAddress] = useState('');
  const [enabled, setEnabled] = useState(true);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  if (runtime.demo || !runtime.gateway || !runtime.deployment || !snapshot || !sameAddress(snapshot.administrator, wallet.account)) return null;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (checking || operations.busy || !runtime.gateway || wallet.walletChainId !== chainId || readError) return;
    setError('');
    setMessage('');
    setChecking(true);
    try {
      const target = normalizeDriverAddress(address);
      if (await runtime.gateway.driverStatus(target) === enabled) {
        setMessage(`A carteira já está ${enabled ? 'habilitada' : 'sem habilitação'}. Nenhuma transação é necessária.`);
        return;
      }
      operations.request({
        title: enabled ? 'Habilitar esta carteira?' : 'Revogar esta habilitação?',
        description: enabled ? 'A carteira poderá aceitar ofertas de outras pessoas. A transação exige sua assinatura como administrador e custa apenas gas.' : 'A carteira não poderá aceitar novas ofertas. As permissões em corridas já aceitas permanecem válidas.',
        details: [['Carteira', target], ['Ação', enabled ? 'Habilitar motorista' : 'Revogar habilitação']],
        button: enabled ? 'Confirmar habilitação' : 'Confirmar revogação',
        async execute() {
          if (!runtime.gateway) throw new Error('A implantação não está disponível.');
          return runtime.gateway.setDriver(await wallet.getSigner(), target, enabled);
        },
        onDone() { setMessage(`${enabled ? 'Habilitação' : 'Revogação'} confirmada para ${target}.`); },
      });
    } catch (error) { setError(explainError(error)); }
    finally { setChecking(false); }
  };

  return <section className="driver-admin" aria-label="Administração de motoristas">
    <div className="eyebrow">ADMINISTRAÇÃO</div><h3>Habilitar motoristas</h3>
    <p className="help-note">Este painel aparece para a carteira administradora da factory. Habilitar ou revogar exige uma transação assinada por essa carteira.</p>
    <form onSubmit={(event) => void submit(event)}>
      <label htmlFor="admin-driver-address">Endereço da carteira do motorista</label>
      <input id="admin-driver-address" value={address} onChange={(event) => { setAddress(event.target.value); setError(''); setMessage(''); }} placeholder="0x…" spellCheck={false} autoComplete="off" required aria-invalid={Boolean(error)} />
      <label htmlFor="admin-driver-action">Permissão do motorista</label>
      <select id="admin-driver-action" value={enabled ? 'enable' : 'revoke'} onChange={(event) => { setEnabled(event.target.value === 'enable'); setMessage(''); setError(''); }}><option value="enable">Habilitar para novos aceites</option><option value="revoke">Revogar novos aceites</option></select>
      {error && <Notice error>{error}</Notice>}
      {message && <Notice>{message}</Notice>}
      <button type="submit" className="button full" disabled={checking || operations.busy || wallet.walletChainId !== chainId || Boolean(readError)}>{checking ? 'Consultando habilitação…' : enabled ? 'Revisar habilitação' : 'Revisar revogação'}</button>
    </form>
    <p className="help-note">Factory administrada: <ExplorerLink value={runtime.deployment.factoryAddress} /></p>
  </section>;
}
