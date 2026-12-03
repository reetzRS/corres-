import { useState } from 'react';
import { RefreshCw, WalletCards } from 'lucide-react';
import { Brand } from '../components/Brand';
import { Notice } from '../components/Notice';
import { networkLabel, chainId } from '../config/runtime';
import { shortAddress } from '../domain/rides';
import { BookingPage } from '../features/booking/BookingPage';
import { HelpPage } from '../features/help/HelpPage';
import { OffersPage } from '../features/rides/OffersPage';
import { MyRidesPage } from '../features/rides/MyRidesPage';
import { RideDetail } from '../features/rides/RideDetail';
import { RidesProvider, useRides } from '../features/rides/RidesProvider';
import { WalletModal } from '../features/wallet/WalletModal';
import { WalletProvider, useWallet } from '../features/wallet/WalletProvider';
import { OperationsProvider } from '../features/transactions/OperationsProvider';
import { RuntimeProvider, useRuntime } from './RuntimeProvider';
import { useHashRoute } from './useHashRoute';
import protocol from '../../../shared/protocol.json';

function Shell() {
  const runtime = useRuntime();
  const wallet = useWallet();
  const data = useRides();
  const route = useHashRoute();
  const [walletOpen, setWalletOpen] = useState(false);
  const onWallet = () => { wallet.clearError(); setWalletOpen(true); };
  return <>
    <a className="skip-link" href="#main" onClick={(event) => { event.preventDefault(); document.getElementById('main')?.focus(); }}>Ir para o conteúdo</a>
    <div className="environment-bar"><span>{runtime.demo ? 'PRÉVIA VISUAL' : 'REDE DE TESTE'}<span className="environment-bar__divider">/</span>{runtime.demo ? 'Dados de exemplo · sem transações' : `${networkLabel} · use apenas ETH de teste`}</span>
      {runtime.demo ? <a href="#minhas">Explorar estados da corrida</a> : <button onClick={() => void data.refresh()} disabled={data.syncing}><RefreshCw size={13} className={data.syncing ? 'spin' : ''} />Atualizar dados</button>}
    </div>
    <header className="header"><Brand /><nav aria-label="Navegação principal">{[['pedir', 'Pedir corrida'], ['ofertas', 'Ofertas'], ['minhas', 'Minhas corridas'], ['ajuda', 'Como funciona']].map(([page, label]) => <a key={page} href={`#${page}`} aria-current={route.page === page ? 'page' : undefined}>{label}</a>)}</nav>
      <div className="header__tools"><span className="network-label"><i aria-hidden="true" />{networkLabel}<small>teste</small></span><button className="wallet-button" onClick={onWallet}><WalletCards size={18} /><span>{wallet.account && !runtime.demo ? shortAddress(wallet.account) : 'Conectar carteira'}</span></button></div>
    </header>
    <main id="main" tabIndex={-1}>
      {runtime.deployment && runtime.deployment.protocolSchemaVersion !== protocol.schemaVersion && <Notice action={<a className="button button--secondary" href={window.location.pathname}>Abrir versão atual</a>}>Você está consultando corridas do contrato antigo. Esta visualização permite cancelamento, expiração, conclusão e retirada de créditos. Criar corridas e iniciar diretamente exige a nova factory.</Notice>}
      {runtime.error && <Notice error action={<button className="button button--secondary" onClick={() => window.location.reload()}>Recarregar</button>}>{runtime.error}</Notice>}
      {data.error && <Notice error action={<button className="button button--secondary" disabled={data.syncing} onClick={() => void data.refresh()}>Tentar novamente</button>}>{data.error}</Notice>}
      {!runtime.demo && wallet.account && wallet.walletChainId !== chainId && <Notice action={<button className="button button--secondary" onClick={onWallet}>Ajustar rede</button>}>Sua carteira está em outra rede. Você pode consultar as corridas, mas as transações estão bloqueadas.</Notice>}
      {route.page === 'pedir' && <BookingPage onWallet={onWallet} onOpenRide={route.openRide} />}
      {route.page === 'ofertas' && <OffersPage onWallet={onWallet} onOpenRide={route.openRide} />}
      {route.page === 'minhas' && <MyRidesPage onWallet={onWallet} onOpenRide={route.openRide} />}
      {route.page === 'ajuda' && <HelpPage />}
    </main>
    <footer className="footer"><Brand compact /><span>Feito de caminhos. Conectado por pessoas.</span><span>Espírito Santo, na identidade. <span className="flag" aria-label="azul, branco e rosa" /></span></footer>
    <RideDetail address={route.rideAddress} onClose={route.closeRide} onWallet={onWallet} />
    <WalletModal open={walletOpen} onClose={() => setWalletOpen(false)} />
  </>;
}

export function App() {
  return <RuntimeProvider><WalletProvider><RidesProvider><OperationsProvider><Shell /></OperationsProvider></RidesProvider></WalletProvider></RuntimeProvider>;
}
