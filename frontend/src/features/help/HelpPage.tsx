import { Check, Route, WalletCards } from 'lucide-react';
import { PageHeading } from '../../components/PageHeading';
import { ExplorerLink } from '../../components/ExplorerLink';
import { useRuntime } from '../../app/RuntimeProvider';
import { networkLabel } from '../../config/runtime';
import { useRides } from '../rides/RidesProvider';
import protocol from '../../../../shared/protocol.json';
import { DeploymentHistory } from './DeploymentHistory';

export function HelpPage() {
  const { deployment, demo } = useRuntime();
  const { snapshot } = useRides();
  const windows = snapshot?.windows ?? protocol.defaultWindows;
  const questions = [
    ['O que acontece se ninguém aceitar?', `Depois de ${windows.acceptWindow / 60} minutos, qualquer carteira pode solicitar a expiração pela factory. Só depois dessa transação o contrato credita o reembolso ao passageiro, que ainda precisa retirá-lo.`],
    ['Quem pode cancelar a corrida?', 'O passageiro pode cancelar uma oferta aberta dentro do prazo. Após o aceite, o motorista associado pode cancelar antes do início, também dentro do prazo. A tarifa integral fica disponível para retirada pelo passageiro.'],
    ['Como o motorista inicia a corrida?', 'Depois do aceite, o motorista associado abre o detalhe, clica em “Iniciar corrida” e confirma a transação na própria carteira. Não é necessário código nem uma autorização separada do passageiro. O contrato verifica a carteira do motorista, o estado e o prazo.'],
    ['E se o passageiro não confirmar a chegada?', 'Na regra deste protótipo, a expiração reembolsa o passageiro mesmo que o trajeto físico tenha ocorrido. O contrato não comprova deslocamento. Esse limite precisa ser resolvido antes de qualquer uso real.'],
    ['Como obter habilitação para dirigir?', 'Abra sua carteira no site e expanda “Quero ser motorista”. Copie seu endereço e envie ao administrador da demonstração. Ele conecta a própria carteira e confirma a habilitação no painel “Habilitar motoristas”, sem editar arquivos. A aprovação continua administrativa; ela não fornece ETH de teste e não requer compartilhar sua chave privada.'],
    ['O que muda quando um prazo vence?', 'O relógio da interface é uma estimativa visual. A permissão de expirar segue o timestamp dos blocos da rede. O estado e o crédito só mudam depois da transação confirmada. Na rede local, é preciso produzir um novo bloco para atualizar o timestamp.'],
  ];
  return <>
    <PageHeading eyebrow="ANTES DE EMBARCAR" title="Todo caminho começa com um combinado." description="Uma corrida entre duas pessoas, com regras visíveis para as duas." />
    <section className="help-intro"><h2>Vocês fazem o trajeto.<br />O contrato guarda a tarifa.</h2><p>O passageiro define o valor e o motorista decide aceitar. A tarifa integral é creditada ao motorista quando o passageiro confirma a conclusão. O custo de rede é separado.</p></section>
    <section className="help-steps" aria-label="Como usar">
      <article><WalletCards /><h3>Prepare sua carteira</h3><p>Use uma extensão compatível com Ethereum, como MetaMask, e a rede {networkLabel}. Tenha ETH de teste para a tarifa e o gas. Para dirigir, solicite habilitação ao administrador.</p></article>
      <article><Route /><h3>Combine o seu corre</h3><p>Escolha as zonas e ofereça uma tarifa. São {windows.acceptWindow / 60} min para aceitar e {windows.startWindow / 60} min para o motorista iniciar diretamente pela própria carteira.</p></article>
      <article><Check /><h3>Confirme e retire</h3><p>O passageiro tem {windows.completionWindow / 60} min após o início para confirmar. O motorista retira o crédito em uma transação separada. Cancelamento e expiração creditam o passageiro.</p></article>
    </section>
    <div className="section-heading"><h2>Combinados às claras</h2></div>
    {questions.map(([question, answer], index) => <details key={question} open={index === 0}><summary>{question}</summary><p>{answer}</p></details>)}
    <div className="help-note"><p>As zonas são fictícias: {protocol.zones.map((zone) => `${zone.label} (${zone.id})`).join(', ')}. Não informe endereços pessoais ou localização real.</p>
      {demo ? <p>Você está em uma prévia visual: os exemplos não representam corridas reais e nenhuma transação é enviada.</p> : <p>Rede configurada: {networkLabel}. {deployment && <>Factory: <ExplorerLink value={deployment.factoryAddress} />.</>}</p>}
      <p>Para Sepolia, consulte os <a className="text-link" href="https://ethereum.org/developers/docs/networks/#sepolia" target="_blank" rel="noreferrer">faucets listados na documentação do Ethereum</a>. Na rede local, use apenas as contas de desenvolvimento do seu próprio nó.</p>
    </div>
    <DeploymentHistory />
  </>;
}
