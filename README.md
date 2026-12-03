# corrES — corridas P2P

Protótipo de solicitação e pagamento de corridas com ETH de teste. Cada corrida tem seu próprio contrato e retém a tarifa até o passageiro confirmar a conclusão ou até haver cancelamento ou expiração.

**Site público:** [corres-dapp.vercel.app](https://corres-dapp.vercel.app/). A factory atual do repositório está registrada em `deployments/sepolia.json`; a nova versão só será usada no site após republicar o frontend.

Revisão de 03/12/2026: o motorista associado inicia a corrida diretamente com `Ride.start()`, confirmando uma transação na própria carteira. A autorização adicional do passageiro e o campo de copiar/colar foram removidos. A nova factory (protocolo 2) já foi implantada; resta publicar os commits e gerar outro deployment do frontend na Vercel. A marca **corrES** e a habilitação administrativa de motoristas pela interface permanecem.

## Executar localmente

Com Node.js 22.12 ou superior e npm, instale as dependências fixadas no lockfile e execute a suíte de testes.

```sh
npm ci
npm test
npm run export:contracts
```

Para manter uma rede aberta para a demonstração, execute `npm run node` em um terminal. Em outro, execute `npm run deploy:local`. O deploy escreve `deployments/localhost.json` com endereço da factory, administrador, rede, bloco e hash da implantação, hash do bytecode, prazos, compilador, referência Git e ABIs. A primeira conta do Hardhat administra os motoristas; a segunda é habilitada para a demonstração por padrão. `DRIVER_ADDRESSES` permite indicar outros endereços explicitamente.

Recarregar um cliente preserva as corridas enquanto o nó estiver rodando. Ao encerrar e iniciar o nó novamente, execute o deploy para criar uma nova factory na rede local.

## Fluxo dos contratos

1. O passageiro chama `RideFactory.createRide` com origem, destino e tarifa em wei, enviando a mesma tarifa em ETH. Os IDs válidos são de 1 a 4 e podem coincidir.
2. Uma carteira habilitada e distinta do passageiro aceita em até 5 minutos.
3. O motorista associado tem até 5 minutos após o aceite para chamar `Ride.start()`, sem argumentos. Ele confirma a transação na própria carteira; o contrato verifica remetente, estado e prazo. O passageiro não precisa gerar ou enviar código nem assinatura adicional.
4. Após o início, o passageiro tem até 15 minutos para confirmar. A confirmação credita ao motorista a tarifa integral. O passageiro pode cancelar enquanto a oferta está aberta, e o motorista pode cancelar depois do aceite e antes do início, dentro dos respectivos prazos.
5. A partir do prazo vigente, qualquer carteira pode chamar `RideFactory.expireRide(endereco)` para expirar uma corrida criada por essa factory. Ela valida `isRide(endereco)` e chama `Ride.expire()` na mesma transação. A instância continua verificando prazo e estado, credita o passageiro e emite `RideExpired` em seu próprio endereço. Chamar `Ride.expire()` diretamente também continua permitido.
6. Cancelamento e expiração creditam a tarifa ao passageiro. O beneficiário chama `Ride.withdraw()` diretamente para receber o crédito em uma transação separada. A factory não recebe a tarifa e não pode redirecionar o crédito. Aceite, início, conclusão e cancelamento também permanecem diretamente na corrida: numa chamada encaminhada pela factory, `msg.sender` seria o endereço dela.

O vencimento do prazo não executa transações automaticamente. Na demonstração, se o passageiro não confirmar uma corrida realizada, a expiração também o reembolsa; essa política não resolve disputas sobre prestação do serviço.

## Executar o frontend

A interface React/TypeScript está em `frontend/`, como workspace npm. O [estudo visual fornecido](https://corres-estudo-visual-rs.leftskunk8.chatgpt.site/) orienta a aparência inicial; os IDs e nomes das zonas permanecem os de `shared/protocol.json`, conforme decidido: Centro (1), Campus (2), Estação (3) e Parque (4).

```sh
npm run frontend
```

Abra `http://127.0.0.1:5173/?demo=1` para revisar a aparência sem nó ou extensão de carteira. Esse modo tem exemplos explicitamente identificados, permite navegar, filtrar, consultar detalhes e revisar o formulário; não cria corridas nem simula transferências nem conexão de carteiras fictícias. O arquivo `src/config/examples.ts` fica separado da integração real.

Para usar os contratos, mantenha três terminais:

1. `npm run node` — mantém o nó local ativo.
2. `npm run deploy:local` — gera o manifest e habilita a segunda conta como motorista.
3. `npm run frontend` — abra `http://127.0.0.1:5173/`, sem `?demo=1`.

Use uma carteira com extensão compatível com Ethereum. Selecione Hardhat local, chain ID `31337`, RPC `http://127.0.0.1:8545`; o modal também oferece a troca/adição da rede com aprovação do usuário. Use contas do seu nó local para experimentar. O papel é definido por corrida: qualquer conta pode pedir, enquanto o aceite exige habilitação e uma conta diferente da do passageiro. O administrador habilita motoristas pelo painel da carteira ou pelo script administrativo.

O Vite serve o manifest local diretamente em `/deployment.json`; depois de reiniciar o nó, execute outro deploy e recarregue a página. Bytecode e bloco de implantação são conferidos antes de carregar as corridas. Uma implantação configurada e indisponível produz um erro visível; a interface não substitui silenciosamente dados reais por exemplos.

Em desenvolvimento, a rede padrão é localhost; em build, Sepolia. Para testar o frontend com uma implantação Sepolia existente, configure `frontend/.env.local` conforme `frontend/.env.example`, ou execute `VITE_NETWORK=sepolia npm run frontend`. O RPC de leitura funciona sem carteira. A conexão da carteira é necessária para enviar e assinar transações.

```sh
npm run frontend:check
npm run frontend:test
npm run frontend:e2e
npm run frontend:build
```

O build estático fica em `frontend/dist/`. O manifest da rede escolhida é incorporado como `deployment.json`; se ainda não existir, o arquivo será `null` e a versão construída ficará em prévia sem transações. Para a entrega funcional pública, implante em Sepolia antes de construir/publicar e confira se o manifest contém o endereço correto. Configure `VITE_PUBLIC_RPC_URL` para um endpoint de leitura público com CORS e logs históricos; o endpoint padrão deve ser validado antes da hospedagem. `VITE_BASE_PATH` permite publicação sob um subdiretório; as rotas usam hash e sobrevivem a recarga em hosts estáticos.

## Arquitetura do frontend e guia de manutenção

O objetivo é permitir revisões com o designer sem reescrever a integração. As camadas têm responsabilidades distintas:

| Camada | Arquivos/pastas | Responsabilidade |
| --- | --- | --- |
| Composição | `src/app/` | Providers, carregamento da configuração, layout principal e navegação por hash. |
| Componentes visuais | `src/components/` | Marca, modal acessível, avisos, cabeçalhos, rota e links do explorador. Não enviam transações. |
| Funcionalidades | `src/features/booking`, `rides`, `wallet`, `drivers`, `transactions`, `help` | Formulário, ofertas, minhas corridas, detalhe, ações, carteira, habilitação de motoristas, revisão de operações e ajuda. |
| Domínio | `src/domain/` | Tipos, permissões, estados, comparação de valores e conversão exata entre ETH e wei. Sem React ou chamadas RPC. |
| Serviços | `src/services/` | Leitura dos contratos e eventos, envio de ações, confirmação em RPC fixo e tradução de erros. |
| Configuração | `src/config/` | Validação do manifest, seleção da rede, links e exemplos exclusivamente visuais. |
| Estilos | `src/styles/` | Tokens, elementos básicos, layout, corridas e superfícies de modal. |

O fluxo é: telas consomem providers/hooks; as regras de permissão vêm do domínio; a comunicação com os contratos passa por `RideGateway`. Não instancie contratos dentro de novos componentes visuais nem mantenha um segundo estado de corridas nas telas. Inputs e filtros podem ser locais; fundos, papéis, prazos e estados vêm da blockchain.

### Onde fazer cada alteração

| Alteração desejada | Ponto de entrada |
| --- | --- |
| Cores, fontes e espaçamento compartilhado | `src/styles/tokens.css` |
| Botões, formulários, foco e avisos | `src/styles/base.css` e `src/components/` |
| Cabeçalho, rodapé, navegação e breakpoints gerais | `src/app/App.tsx`, `src/styles/layout.css` |
| Cartaz azul/rosa e seu SVG | `src/features/booking/RoutePoster.tsx` |
| Campos e revisão de uma nova corrida | `src/features/booking/BookingForm.tsx` |
| Linhas, filtros e estados das corridas | `src/features/rides/`, `src/styles/rides.css` |
| Detalhe lateral e ações por participante | `RideDetail.tsx` para apresentação; `RideActions.tsx` para orquestração; `domain/rides.ts` para permissões |
| Modais de carteira e de operação | `features/wallet/WalletModal.tsx`, `features/transactions/OperationsProvider.tsx`, `styles/overlays.css` |
| Solicitação de habilitação e painel administrativo | `features/drivers/DriverAccess.tsx` e `DriverAdminPanel.tsx`; validação de endereço em `domain/drivers.ts` e chamada on-chain em `services/rideGateway.ts` |
| Texto de ajuda e instruções | `features/help/HelpPage.tsx` |
| Mensagens de falha | `src/services/errors.ts` |
| Regras, estados, zonas ou versão do protocolo | Primeiro contratos e `shared/protocol.json`; depois testes, ABIs e integração |
| Descoberta e atualização por eventos | `src/services/rideGateway.ts` e `features/rides/useRideData.ts` |

Os caminhos desta tabela são relativos a `frontend/src`, salvo quando começam com `src/` ou `shared/`. A fonte de verdade de IDs de zonas, enum e versão do protocolo é `shared/protocol.json`; não duplique esse catálogo no JSX. As fontes Open Sans/Open Sans Condensed foram preservadas da referência, com licença e créditos em `frontend/public/fonts/`.

### Estado, sincronização e transações

- `RuntimeProvider` carrega e valida somente o manifest da rede escolhida. O código de Vite lê apenas variáveis públicas `VITE_*`; a `.env` de implantação da raiz não é carregada no bundle. `?demo=1` evita a leitura da implantação e mantém operações bloqueadas.
- `WalletProvider` trata o provedor EIP-1193 da extensão, conexão, `accountsChanged` e `chainChanged`. A consulta usa RPC independente da extensão. Rede incorreta bloqueia ações e permite solicitar troca de rede.
- O snapshot também lê `administrator()` da factory. O painel de motoristas aparece apenas quando a conta conectada corresponde a esse endereço; o gateway confere novamente o administrador e a habilitação atual antes de enviar `setDriver`. O próprio contrato continua impondo a autorização, independentemente da interface. O evento `DriverStatusChanged` atualiza as permissões nas outras carteiras.
- `RideGateway.snapshot()` consulta logs da factory e das instâncias em intervalos de até 1.000 blocos, com concorrência limitada. Os eventos acionam a reconstrução e as leituras usam o mesmo bloco. O checkpoint só avança depois de todas as consultas terem sucesso. Uma reorganização invalida o checkpoint e reconstrói o histórico em memória.
- `useRideData` serializa pedidos de atualização e descarta respostas de contas antigas. Os listeners são removidos no cleanup. Recarregar a página reconstrói corridas confirmadas a partir dos logs; não depende de `localStorage` para fundos ou histórico.
- As permissões usam o timestamp do último bloco. `Countdown` apenas interpola a exibição; não libera ações, não expira a corrida e não credita fundos pelo relógio do navegador.
- `OperationsProvider` separa revisão, aprovação, envio, confirmação e falha; impede duplicar a operação em andamento e oferece acompanhamento em segundo plano. `services/confirmation.ts` acompanha o hash no RPC de leitura fixo, reconhece substituição/cancelamento pelo nonce e limita a espera a três minutos. Trocar de rede na extensão não troca o RPC usado para acompanhar uma transação já enviada.
- `RideActions` oferece **Iniciar corrida** somente ao motorista associado de uma corrida aceita e dentro do prazo. O gateway envia `start()` sem payload adicional. O contrato impõe a mesma permissão, independentemente da interface. Não se encaminham ações de passageiro/motorista pela factory; somente a expiração usa essa entrada.
- `protocolSchemaVersion` diferencia implantações antigas (1, `start(bytes)`) da atual (2, `start()`). A ABI é conferida contra essa versão. Contratos antigos ficam disponíveis para consulta, cancelamento, expiração, conclusão e retirada; a interface bloqueia novas criações, aceites e início neles. `features/help/DeploymentHistory.tsx` oferece os links de recuperação, sem endereço fixo no componente.

A abordagem atende ao volume de demonstração. Para um histórico grande, será necessário evoluir paginação, cache e indexação. Uma confirmação não é finalização irreversível. Se o acompanhamento falhar ou atingir o limite, consulte o hash e atualize os dados antes de reenviar; uma transação pendente não é cancelada pelo fechamento do modal.

### Testes do frontend

`frontend:test` usa Vitest/Testing Library para dinheiro com precisão de wei, permissões e limites de prazo, prévia sem transações e acompanhamento de confirmações/substituições. `frontend:check` executa TypeScript estrito e ESLint, incluindo regras de hooks.

`frontend:e2e` usa Playwright com Google Chrome instalado (`PLAYWRIGHT_CHANNEL` permite selecionar outro canal instalado). O teste inicia e encerra um nó exclusivo em `127.0.0.1:18545` e Vite em `127.0.0.1:4173`, com manifests em uma pasta temporária. Ele falha se a porta do nó já estiver ocupada e não sobrescreve o deploy local do desenvolvedor. As carteiras são adaptadores EIP-1193 de teste para contas desbloqueadas desse nó; transações, eventos e pagamentos são executados nos contratos reais locais. Esse adaptador não faz parte do bundle de produção.

Os cenários cobrem layout em desktop/360 px, ausência de rolagem horizontal, ciclo com duas carteiras e atualização automática entre clientes, início direto pelo motorista, pagamento e retirada, cancelamento, expiração pela factory, reembolso, recuperação após recarga, mudanças de conta/rede e acompanhamento de transação durante troca de rede. A validação com extensão e RPC de Sepolia ocorre na etapa de publicação pública.

Os seis cenários de navegador também validam o início direto e a recuperação de crédito de uma instância real do protocolo 1, compilada com a entrada histórica arquivada. Também validam `corrES` no título e no logotipo e o fluxo administrativo: um visitante sem habilitação compartilha seu endereço, o administrador o habilita pela interface e a carteira do visitante passa a aceitar corridas. A revogação preserva as ações em corridas já aceitas. Endereço zero é rejeitado antes da assinatura e repetir uma configuração já aplicada não envia outra transação. Tipos, lint, 19 testes do frontend e build de entrega passaram nesta revisão.

## Integração com o frontend

A estrutura visual do frontend pode ser desenvolvida independentemente. Os arquivos de integração são:

| Arquivo | Conteúdo |
| --- | --- |
| `shared/protocol.json` | Zonas fictícias com IDs de 1 a 4, estados numéricos, moeda, prazos padrão, redes e versão do protocolo. Os nomes das zonas são rótulos de demonstração; os IDs são os valores usados no contrato. |
| `shared/abi/RideFactory.json` | ABI compilada da factory, incluindo `isRide` e `expireRide`. |
| `shared/abi/Ride.json` | ABI compilada da corrida e seus eventos. |
| `deployments/<rede>.json` | Endereço, bloco inicial para consulta dos logs, rede, prazos efetivos e ABIs daquela implantação. Os valores do contrato/manifest prevalecem sobre os prazos padrão. |

`npm run export:contracts` regenera as ABIs e a entrada Standard JSON de verificação do código atual, sem realizar deploy. A suíte confere ABIs, início exclusivo pelo motorista, limite de prazo e bloqueio de publicação com manifest antigo. A entrada da versão anterior está preservada em `deployments/verification/history/`. Ao mudar os contratos, regenere as ABIs, execute os testes e publique uma nova factory antes de atualizar o manifest usado pela interface. Não combine um endereço antigo com uma ABI nova incompatível.

Para conectar, valide o chain ID da carteira contra o manifest. Instancie a factory com `factoryAddress` e sua ABI. Descubra as corridas por `RideCreated` a partir de `deploymentBlock`, consultando intervalos de blocos limitados. Use somente endereços dessa factory, reconciliando o resultado com o estado atual das instâncias. O registro `isRide` pode confirmar a origem de uma instância. Uma nova factory não migra corridas nem créditos de implantações anteriores.

O início é uma transação do motorista associado. Exemplo com ethers 5, após validar rede, estado e conta:

```js
const tx = await ride.connect(driverSigner).start();
await tx.wait(1);
// Releia state() e deadline() após a confirmação.
```

A carteira assina a própria transação e o motorista paga o gas. O passageiro continua sendo o único participante que confirma a conclusão e libera o pagamento. Converta tarifas com `ethers.utils.parseEther` e exiba com `formatEther`, sem usar ponto flutuante. `credit` é um valor disponível para retirada; não significa que o ETH já chegou à carteira.

| Evento | Endereço emissor | Reação esperada da interface |
| --- | --- | --- |
| `RideCreated` | Factory | Descobrir a instância, ler seus dados e incluí-la nas listas pertinentes. |
| `DriverStatusChanged` | Factory | Consultar novamente a habilitação e recalcular os aceites permitidos. |
| `RideAccepted`, `RideStarted` | Corrida | Atualizar participantes, estado, prazo e ações. |
| `RideCompleted`, `RideCancelled`, `RideExpired` | Corrida | Atualizar estado, beneficiário e crédito disponível. |
| `CreditWithdrawn` | Corrida | Atualizar o crédito e indicar a retirada confirmada. |

Capture os eventos por listeners ou polling dos logs, inclusive quando a transação foi enviada por outro cliente. O evento de expiração é emitido pela corrida mesmo quando a transação foi enviada à factory. Não dependa apenas de eventos decodificados com a ABI da factory no recibo: use a ABI de `Ride` para seus logs. Após confirmação, releia o estado; trate reorganizações e descarte listeners e dados antigos ao trocar conta ou rede. Consulte timestamps de novos blocos para determinar quais prazos venceram.

Ensaio de integração: abrir dois perfis de navegador, criar a corrida como passageiro e aceitar como motorista no outro perfil. A primeira tela deve mudar sem recarga manual. Repetir para expiração pela factory e retirada direta do crédito pelo passageiro. O cenário está automatizado localmente nos testes de navegador; repetir com a implantação Sepolia antes da entrega pública.

## Preparar e implantar em Sepolia

O projeto exige Sepolia, chain ID `11155111`. A factory foi implantada em 03/12/2026; os dados estão registrados abaixo e em `deployments/sepolia.json`. Para reproduzir uma nova implantação, siga os passos desta seção. Crie `.env` a partir de `.env.example` e configure:

- `SEPOLIA_RPC_URL`: RPC HTTPS da rede, acessível pela máquina de implantação.
- `SEPOLIA_PRIVATE_KEY`: chave de uma carteira dedicada aos testes, com ETH de Sepolia para gas. Não use as chaves conhecidas do Hardhat nem uma carteira de uso pessoal.
- `DRIVER_ADDRESSES`: lista opcional de carteiras públicas a habilitar, separadas por vírgula. Em Sepolia não existe segunda conta implícita.
- `ACCEPT_WINDOW_SECONDS`, `START_WINDOW_SECONDS`, `COMPLETION_WINDOW_SECONDS`: prazos positivos em segundos, opcionais; padrões 300, 300 e 900.

A configuração lê `.env` automaticamente; variáveis já exportadas no processo têm precedência. `.env` e suas variações privadas são ignorados pelo Git. Endpoints privados, chaves e credenciais não são exportados ao frontend. O RPC de leitura do navegador deve ser configurado separadamente com acesso apropriado para cliente público.

```sh
npm ci
npm test
npm run export:contracts
npm run deploy:sepolia
```

O deploy verifica configuração, chain ID e saldo estimado para implantação e habilitação dos motoristas, incluindo uma margem de 20%. O custo pode variar entre a estimativa e a inclusão. Aguarda duas confirmações em Sepolia e grava `deployments/sepolia.json`. A referência Git e `sourceDirty` identificam o código usado; para uma entrega reproduzível, execute a publicação com a árvore de fontes limpa e registre a revisão.

Cada implantação também fica em `deployments/history/<rede>-<endereco>.json`; a versão atual é o arquivo `<rede>.json`. Manifests locais são ignorados pelo Git. O manifest público de Sepolia deve ser versionado após o deploy e usado pelo frontend publicado. O endereço é salvo antes da habilitação dos motoristas: se essa etapa falhar, retome com o comando administrativo, evitando um novo deploy desnecessário.

Antes de divulgar a implantação, confira a transação e o bytecode em `https://sepolia.etherscan.io`, verifique o código-fonte com a versão do compilador, otimização e argumentos registrados no manifest, habilite os motoristas e execute os cenários com duas carteiras. A verificação no explorador e o ensaio público ficam para a implantação efetiva. A configuração local pode usar avanço de tempo nos testes; Sepolia exige esperar o prazo real.

## Habilitar ou revogar motoristas

### Pela interface

A factory atual mantém a aprovação pelo administrador. O visitante pode solicitar habilitação compartilhando seu endereço; somente a transação assinada pelo administrador efetiva a permissão. Este modelo mantém a aprovação administrativa e dispensa alterações no `.env` a cada participante.

Para quem quer dirigir:

1. Abra [o site](https://corres-dapp.vercel.app/) sem `?demo=1` e conecte a carteira em Sepolia.
2. Abra o botão da carteira no cabeçalho e expanda **Quero ser motorista**.
3. Copie seu endereço e envie ao administrador pelo canal combinado. O site não mantém fila de solicitações nem envia esse pedido pela blockchain.
4. Aguarde a aprovação. Após `DriverStatusChanged` ser confirmado, a carteira conectada passa a mostrar **Habilitado** e pode aceitar ofertas de outros passageiros.

Para o administrador:

1. Conecte a carteira que implantou a factory. O endereço atual consta na seção de implantação abaixo e é conferido diretamente no contrato.
2. Abra o botão da carteira no cabeçalho. O painel **Habilitar motoristas** aparece apenas para essa conta e na rede correta.
3. Informe o endereço do participante, escolha **Habilitar para novos aceites** e clique em **Revisar habilitação**.
4. Confira a carteira na revisão e assine **Confirmar habilitação** na extensão. A operação chama `RideFactory.setDriver(endereco, true)` e custa apenas gas.
5. Para revogar, escolha **Revogar novos aceites** e confirme a transação. As corridas já aceitas preservam as permissões do motorista.

O painel consulta a permissão atual antes de abrir a revisão e evita transações redundantes. Um visitante não pode se auto-habilitar com essa factory. Auto-habilitação ou uma fila de pedidos on-chain exigiriam outro contrato; não fazem parte do modelo selecionado.

### Alternativa por script

Configure `DRIVER_ADDRESS` e `DRIVER_ENABLED` em `.env`. O valor deve ser exatamente `true` para habilitar ou `false` para revogar. Use a chave da conta que implantou a factory.

```sh
npm run driver:sepolia
```

Na rede local, também é possível informar os parâmetros no processo:

```sh
DRIVER_ADDRESS=0xEnderecoDoMotorista DRIVER_ENABLED=true npm run driver:local
```

Substitua o endereço do exemplo por uma carteira válida. O comando lê o manifest da rede selecionada e confere chain ID, bytecode, recibo original da implantação e administrador antes de enviar a transação. Se o estado já é o solicitado, termina sem gastar gas. Revogar impede novos aceites e preserva os poderes do motorista nas corridas já aceitas.

Os participantes precisam de ETH de teste para as próprias transações, além do depósito do passageiro. O cadastro usa somente o endereço público do motorista; nenhuma chave deve ser enviada ao administrador. A habilitação manual deve ser combinada antes da avaliação.

O plano completo está em [implementation-plan.md](implementation-plan.md). O frontend está publicado na Vercel e a factory está implantada em Sepolia. Restam o ensaio público dos fluxos e o registro das evidências técnicas. Formulário, apresentação e vídeo ficam para depois.

## Preparar corridas para a avaliação

Os dados da versão real vêm dos contratos e dos eventos em Sepolia; não existe um banco separado para preencher. Use duas carteiras com ETH de teste, habilite a do motorista pelo painel e crie corridas pela própria interface.

- Crie ofertas no começo do ensaio: elas têm cinco minutos para receber um aceite. Para uma oferta vencida, registre a expiração e retire o reembolso em vez de deixar o depósito pendente.
- Execute uma corrida até a conclusão e a retirada do motorista, outra até cancelamento e retirada do passageiro e outra até expiração pela factory e retirada do passageiro. O histórico confirmado fica disponível após recarregar o site.
- Confira a atualização automática entre os participantes, o início direto pelo motorista e os registros no explorador. Registre os hashes das operações e a versão publicada para os avaliadores.
- `?demo=1` continua disponível para revisar o visual com exemplos. Esse modo não cria dados na rede nem representa o resultado do ensaio real.

## Publicação na Vercel

A configuração `vercel.json` usa a raiz do repositório como Root Directory (`.`), instala os workspaces com `npm ci` e publica `frontend/dist`. Mantenha a raiz selecionada ao importar o repositório: o frontend depende também de `shared/` e `deployments/`. Use Node.js 22.x na Vercel. Referência: [configuração de build da Vercel](https://vercel.com/docs/builds/configure-a-build).

1. O início direto muda o contrato: implante uma factory do protocolo 2 e versione seu manifest antes da publicação. Depois disso, revisões somente visuais podem reutilizar a nova factory.
2. Confira `deployments/sepolia.json` e seu histórico. Verifique a factory no explorador e execute os cenários públicos descritos acima.
3. Importe o repositório na Vercel com Root Directory `.`. Configure `VITE_NETWORK=sepolia`, `VITE_BASE_PATH=/` e `VITE_PUBLIC_RPC_URL` com um endpoint HTTPS destinado a uso público no navegador. Não cadastre `SEPOLIA_PRIVATE_KEY` ou credenciais privadas na hospedagem.
4. O comando `npm run frontend:release` verifica o manifest Sepolia, tipos, lint, testes do frontend e build. Sem manifest válido do protocolo atual e ABI `start()`, a publicação é bloqueada; `frontend:build` continua disponível para prévias locais.
5. Valide a URL publicada: leitura sem carteira, rede 11155111, links do explorador e ciclo com duas carteiras. Repita o ensaio em outro computador. A URL atual é [corres-dapp.vercel.app](https://corres-dapp.vercel.app/).

A validação do manifest no build é estrutural e não substitui conferir o bytecode e a transação na rede. Republicar o frontend mantém os contratos existentes. Para consultar corridas e recuperar créditos anteriores, use os links em **Como funciona → Corridas de contratos anteriores**. O frontend publica os manifests históricos em `deployment-history.json` e aceita `?factory=<endereco>` apenas para contratos desse histórico.

Atualização em 03/12/2026: a factory do protocolo 2 está implantada e o build local usa seu manifest. O início direto entra no site após publicar os commits correspondentes e gerar outro deployment do frontend. O frontend público ainda pode apontar para a factory anterior até essa etapa.

## Implantação atual — protocolo 2 (03/12/2026)

| Evidência | Valor |
| --- | --- |
| Chain ID | `11155111` (Sepolia) |
| Factory | [`0x41914c4051D2bB7abd715b03568C75770a268857`](https://sepolia.etherscan.io/address/0x41914c4051D2bB7abd715b03568C75770a268857) |
| Transação | [`0x6e919735a39c5e264b14a4af28ab007d9c19124e4bd4a1a5a459c1d182ab305d`](https://sepolia.etherscan.io/tx/0x6e919735a39c5e264b14a4af28ab007d9c19124e4bd4a1a5a459c1d182ab305d) |
| Bloco | `12263686` |
| Administrador | `0x5DF398Ef6858187aDE9b9bF4D81591B4fa39e9c2` |
| Motoristas preservados | `0x5DF398Ef6858187aDE9b9bF4D81591B4fa39e9c2` e `0xd84001fA288B4AF31A4E97033c990da1a81f7A93` |
| Prazos | aceite 300 s; início 300 s; conclusão 900 s |
| Gas da implantação da factory | `9571027` |
| Código implantado | Git `311658217d514c63e415faef25ba310f16d089fe`, `sourceDirty=false` |

A implantação e cada habilitação aguardaram duas confirmações. A conferência posterior confirmou recibo, hash do bytecode, administrador, prazos e os dois motoristas. Os dados de criação da transação correspondem exatamente ao bytecode compilado e aos argumentos desta revisão. O manifest atual e seu histórico estão versionados em `deployments/`.

Validação local: 26 testes de backend, 19 de frontend e seis cenários de navegador passaram, com tipos, lint e `frontend:release`. O cenário de recuperação também foi executado pelo link de contratos anteriores na ajuda. O build incorpora o manifest do protocolo 2 e os dois manifests históricos; não contém a chave privada nem o RPC privado da implantação.

A entrada para verificar o código atual no Etherscan é `deployments/verification/sepolia-standard-input.json`: compilador `v0.8.17+commit.8df45f5f`, contrato `contracts/RideFactory.sol:RideFactory`, argumentos `300, 300, 900`. A verificação no explorador continua pendente. A republicação na Vercel e o ensaio do novo fluxo com duas carteiras reais também permanecem pendentes; os commits foram criados somente localmente.

## Implantação anterior — protocolo 1 (03/12/2026)

| Evidência | Valor |
| --- | --- |
| Chain ID | `11155111` |
| Factory | [`0x6FF733144184E03E32E9D80B5A51Fe114Cfd6c0d`](https://sepolia.etherscan.io/address/0x6FF733144184E03E32E9D80B5A51Fe114Cfd6c0d) |
| Transação | [`0xab250dc8b2e9f0a70c0cadb7848e1fcb88a2d6a3df6c35014079f747f63b3023`](https://sepolia.etherscan.io/tx/0xab250dc8b2e9f0a70c0cadb7848e1fcb88a2d6a3df6c35014079f747f63b3023) |
| Bloco | `12261929` |
| Administrador e motorista habilitado | `0x5DF398Ef6858187aDE9b9bF4D81591B4fa39e9c2` |
| Prazos | aceite 300 s; início 300 s; conclusão 900 s |
| Gas da implantação da factory | `15290583` |
| Custo da implantação da factory | `0.015290583` ETH de teste (habilitação do motorista à parte) |
| Site | [corres-dapp.vercel.app](https://corres-dapp.vercel.app/) |

O deploy aguardou duas confirmações. Bytecode e recibo foram consultados novamente e correspondem ao manifest. `frontend:release` passou (tipos, lint, 19 testes e build); o manifest do artefato corresponde ao de Sepolia. O RPC público padrão respondeu ao chain ID e retornou CORS `*`; consulta de histórico e sincronização devem ser exercitadas no ensaio público. A checagem do artefato não encontrou a chave privada nem a URL de RPC privada usada na implantação.

O manifest registra a revisão Git e `sourceDirty=true`, pois os preparativos de hospedagem ainda eram alterações locais no momento do deploy. Preserve o manifest e o histórico junto da versão entregue. Este endereço continua executando a regra antiga e não permite início direto. A atualização exige outra factory; alterar somente a ABI ou o frontend não muda contratos já implantados.

A verificação de código-fonte no explorador ainda está pendente. O arquivo `deployments/verification/history/sepolia-0x6FF733144184E03E32E9D80B5A51Fe114Cfd6c0d-standard-input.json` contém a entrada completa do compilador desta versão anterior para a opção Solidity Standard JSON Input do Etherscan. Selecione o compilador `v0.8.17+commit.8df45f5f`, contrato `contracts/RideFactory.sol:RideFactory` e argumentos de construção `300, 300, 900` (ABI-encoded, quando solicitado). As configurações de otimização já estão na entrada JSON. Isso prepara a verificação, sem declarar o código como verificado.

Os cenários públicos de conclusão/pagamento, cancelamento/reembolso e expiração/reembolso com duas carteiras ainda precisam ter suas evidências registradas. A carteira inicialmente habilitada também é administradora; ela pode habilitar outras carteiras pela interface. Use duas contas diferentes como passageiro e motorista em cada corrida.

## Transição para início direto — protocolo 2

Os contratos antigos são imutáveis. Corridas e créditos não são transferidos à nova factory. O histórico em `deployments/history/` e a entrada de verificação anterior foram preservados; a implantação do protocolo 2 mantém o administrador, as duas habilitações ativas de motoristas e os prazos anteriores.

Após publicar a nova interface, as corridas da primeira factory continuam acessíveis em [consultar corridas anteriores](https://corres-dapp.vercel.app/?factory=0x6FF733144184E03E32E9D80B5A51Fe114Cfd6c0d#minhas) e em **Como funciona → Corridas de contratos anteriores**. Uma oferta aberta pode ser cancelada pelo passageiro; uma corrida aceita pode ser cancelada pelo motorista dentro do prazo. Após o prazo, qualquer carteira pode expirar pela factory. O passageiro retira o reembolso em outra transação. Corridas já em andamento podem ser concluídas normalmente; créditos liquidados permanecem sacáveis pelo beneficiário.

O build de entrega recusa manifests do protocolo 1, evitando publicar uma interface de início direto ligada ao contrato antigo. `frontend:build` continua disponível para prévias e consulta histórica; a publicação deve usar `frontend:release`. O site público permanece na versão anterior até a republicação na Vercel.
