import { useRef, useState } from 'react';
import { Copy } from 'lucide-react';
import { Notice } from '../../components/Notice';
import { sameAddress } from '../../domain/rides';
import { useWallet } from '../wallet/WalletProvider';
import { useRides } from '../rides/RidesProvider';

/** A request is shared by the visitor, not submitted to a fictitious on-chain queue. */
export function DriverAccess() {
  const { account } = useWallet();
  const { snapshot } = useRides();
  const addressField = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState('');
  if (!account || !snapshot) return null;
  if (snapshot.isDriver) return <p className="help-note">Sua carteira está habilitada para aceitar corridas de outros passageiros.</p>;
  if (sameAddress(account, snapshot.administrator)) return <p className="help-note">Você é o administrador. Use o painel abaixo para habilitar sua carteira ou as carteiras dos participantes.</p>;
  return <details className="driver-access"><summary>Quero ser motorista</summary>
    <p>Copie seu endereço e envie ao administrador da demonstração. Ele pode habilitar sua carteira pela interface, assinando uma transação. Depois da confirmação, o aceite será liberado automaticamente.</p>
    <label htmlFor="driver-request-address">Seu endereço para solicitar habilitação</label>
    <input ref={addressField} id="driver-request-address" value={account} readOnly />
    <button className="button button--secondary" onClick={async () => {
      try { await navigator.clipboard.writeText(account); setMessage('Endereço copiado. Envie-o ao administrador para solicitar a habilitação.'); }
      catch { addressField.current?.select(); setMessage('Selecione o endereço, copie e envie ao administrador.'); }
    }}><Copy size={16} /> Copiar meu endereço</button>
    {message && <Notice>{message}</Notice>}
    <p className="help-note">Copiar o endereço não envia uma solicitação pela blockchain. A aprovação continua com o administrador e não exige compartilhar sua chave privada.</p>
  </details>;
}
