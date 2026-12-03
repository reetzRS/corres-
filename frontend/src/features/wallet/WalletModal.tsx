import { WalletCards } from 'lucide-react';
import { Modal } from '../../components/Modal';
import { Notice } from '../../components/Notice';
import { ExplorerLink } from '../../components/ExplorerLink';
import { useRuntime } from '../../app/RuntimeProvider';
import { chainId, networkLabel } from '../../config/runtime';
import { formatEth } from '../../domain/rides';
import { useRides } from '../rides/RidesProvider';
import { useWallet } from './WalletProvider';
import { DriverAccess } from '../drivers/DriverAccess';
import { DriverAdminPanel } from '../drivers/DriverAdminPanel';

export function WalletModal({ open, onClose }: { open: boolean; onClose(): void }) {
  const runtime = useRuntime();
  const wallet = useWallet();
  const { snapshot } = useRides();
  return <Modal open={open} title="carteira" onClose={onClose}>
    <div className="modal__body wallet-panel"><div className="eyebrow">SUA IDENTIDADE NO <span className="brand-word">corrES</span></div><h2>Entre no seu papel.</h2>
      {runtime.demo ? <><p>A prévia usa exemplos visuais. Para realizar operações, configure uma implantação local ou em Sepolia e inicie a versão conectada.</p><Notice>Não há carteiras simuladas nem transações nesta prévia.</Notice><a className="button full" href="#ajuda" onClick={onClose}>Como preparar sua carteira</a></> : <>
        <p>Use sua carteira na rede {networkLabel}. Cada conta pode pedir corridas; aceitar exige habilitação prévia como motorista.</p>
        {wallet.error && <Notice error>{wallet.error}</Notice>}
        {wallet.account ? <>
          <div className="wallet-account"><WalletCards /><div><strong>Carteira conectada</strong><ExplorerLink value={wallet.account} /></div></div>
          {wallet.walletChainId !== chainId ? <Notice action={<button className="button" onClick={() => void wallet.switchNetwork()}>Mudar para {networkLabel}</button>}>A carteira está em outra rede. A mudança depende da sua aprovação.</Notice> : <>
            <dl className="summary"><div><dt>Saldo na rede de teste</dt><dd>{snapshot ? `${formatEth(snapshot.balanceWei)} ETH` : 'Consultando…'}</dd></div><div><dt>Habilitação de motorista</dt><dd>{snapshot ? snapshot.isDriver ? 'Habilitado' : 'Não habilitado' : 'Consultando…'}</dd></div></dl>
            <DriverAccess />
            <DriverAdminPanel />
            <button className="button full" onClick={onClose}>Continuar no corrES</button>
          </>}
          <button className="text-link" onClick={() => { wallet.disconnect(); onClose(); }}>Desconectar deste site</button>
          <p className="help-note">Para trocar de conta, use o seletor da sua carteira. Desconectar aqui não revoga as permissões da extensão.</p>
        </> : <button className="button full" disabled={wallet.connecting} onClick={() => void wallet.connect()}><WalletCards size={19} />{wallet.connecting ? 'Aguardando carteira…' : 'Conectar carteira Ethereum'}</button>}
      </>}
    </div>
  </Modal>;
}
