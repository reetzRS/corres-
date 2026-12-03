# corrES — requisitos e plano de implementação da dApp de corridas P2P

## Simplificação do início — 03/12/2026 (protocolo 2)

Esta revisão substitui a autorização de embarque descrita nas etapas históricas abaixo. O motorista associado inicia com `Ride.start()` sem argumentos, assinando somente a própria transação. Mantêm-se estado aceito, prazo vigente, confirmação final pelo passageiro, pagamentos, cancelamento, expiração e retirada.

Plano de execução:

1. Remover EIP-712 do contrato e do protocolo compartilhado; exportar ABI e entrada de verificação atuais, preservando os artefatos da versão anterior.
2. Remover geração, cópia e colagem de autorização da interface. Manter componentes, regras de domínio e gateway separados; atualizar ajuda e documentação.
3. Validar motorista exclusivo, rejeição de terceiros, corrida distinta, revogação após aceite e início no limite do prazo; executar o ciclo completo com duas carteiras no navegador.
4. Exigir protocolo 2 no build público. Publicar histórico de manifests e links em **Como funciona** para cancelar/expirar corridas anteriores e retirar créditos, sem novas criações, aceites ou início no contrato antigo.
5. Implantar nova factory em Sepolia, preservando administrador, motoristas habilitados e prazos. Conferir recibo, bytecode e permissões; versionar o novo manifest. A nova factory não migra fundos nem corridas.
6. Gerar commits locais e build de entrega. Publicar os commits e republicar na Vercel; repetir o ensaio com o colega e registrar hashes.

Status: etapas 1–5 concluídas. Factory do protocolo 2 implantada em Sepolia: `0x41914c4051D2bB7abd715b03568C75770a268857`, bloco `12263686`, transação `0x6e919735a39c5e264b14a4af28ab007d9c19124e4bd4a1a5a459c1d182ab305d`. Código Git `311658217d514c63e415faef25ba310f16d089fe`, `sourceDirty=false`. Recibo, bytecode e dados de criação conferidos; administrador, dois motoristas ativos e prazos preservados. Corridas e depósitos anteriores permanecem nos contratos originais.

Validação: 26 testes de backend, 19 de frontend, seis cenários de navegador, tipos, lint e build de entrega passaram. O link de recuperação na ajuda foi exercitado até a retirada do passageiro. O build usa o novo manifest e mantém os dois históricos, sem chave ou RPC privado. Na etapa 6, os commits locais e o artefato estão prontos; faltam publicação dos commits, republicação na Vercel e ensaio com o colega. A verificação do código no explorador e as evidências públicas continuam pendentes. Este bloco prevalece sobre as descrições históricas do fluxo com assinatura.

## Primeira implantação — 03/12/2026 (histórico)

Factory implantada em Ethereum Sepolia (chain ID 11155111): `0x6FF733144184E03E32E9D80B5A51Fe114Cfd6c0d`, bloco 12261929. Manifest e histórico em `deployments/`; motorista configurado habilitado. Recibo e hash do bytecode conferidos na rede após o deploy. O build `frontend:release` passou com o manifest real, tipos, lint e 19 testes. Frontend publicado em https://corres-dapp.vercel.app/ e manifest público conferido por HTTP, correspondente à factory Sepolia versionada. Entrada Standard JSON exportada para verificação de código-fonte no explorador, ainda pendente. Ensaio com duas carteiras e três cenários públicos também pendente. As seções datadas de 02/12 abaixo preservam o diagnóstico anterior; a revisão de protocolo 2 no início deste plano registra a implantação atual.

## Revisão de marca e acesso de motoristas — 03/12/2026 (histórico)

- A marca passa de `corres.` para **corrES**, sem ponto final; cabeçalho, rodapé, metadados e textos de navegação foram ajustados. Os identificadores técnicos, a factory e o domínio EIP-712 continuam os do protocolo existente.
- O usuário escolheu manter a aprovação administrativa. O visitante encontra **Quero ser motorista** na área de carteira e compartilha seu endereço com o administrador pelo canal combinado. Não há envio automático nem fila on-chain para esses pedidos.
- A carteira administradora ganha o painel **Habilitar motoristas** na interface. Ela revisa e assina `setDriver(endereco, true/false)` para habilitar/revogar, usando a factory atual e pagando somente gas; não é necessário editar o `.env` para cada participante.
- O administrador é lido da factory no snapshot. A interface e o gateway conferem a conta, e o contrato continua impondo a autorização. Endereços inválidos são rejeitados antes da assinatura; uma configuração já aplicada não produz outra transação.
- A validação local passou em tipos, lint, 19 testes do frontend, build de entrega e cinco cenários de navegador. O cenário novo comprova habilitação/revogação pela interface, atualização no visitante, aceite depois da habilitação, preservação das permissões em corrida já aceita e bloqueio de repetição desnecessária.
- O site publicado foi consultado por HTTP e o manifest corresponde à factory de Sepolia. Esta revisão exige apenas atualização do frontend na Vercel, sem nova implantação do contrato. O roteiro e as evidências do ensaio real continuam pendentes.

## Objetivo e referência

Entregar uma dApp com frontend funcional e organizado, acessível por uma URL pública HTTPS, e contratos implantados na rede de teste Sepolia, conforme a especificação da disciplina. Pares e avaliadores devem conseguir consultar a aplicação e executar o fluxo de passageiro e motorista com suas próprias carteiras, sem executar um nó ou instalar o projeto. Manter a rede local para desenvolvimento e testes automatizados.

O passageiro deposita o preço ofertado, o motorista escolhe se aceita e o contrato destina 100% da tarifa ao motorista quando o passageiro confirma a conclusão. Cada participante ainda paga o gas das transações que assina, usando ETH de teste.

A inspiração é o caso **Peer-to-peer ride-hailing**, que começa na página 49 impressa do relatório do International Transport Forum e discute a intermediação, as comissões e o caso TADA nas páginas 50–51. Na seção anterior, a página 48 descreve um exemplo de retenção e repasse de pagamento em contratos inteligentes no contexto de MaaS. A factory por corrida e as regras de confirmação abaixo são escolhas deste projeto. [ITF, *Forging Links: Unblocking Transport with Blockchain?* (2021)](https://doi.org/10.1787/738454bb-en)

## Conformidade com a especificação técnica da disciplina

Fonte obrigatória: [2026-2-Especificação do Projeto Final.pdf](<2026-2-Especificação do Projeto Final.pdf>), seção “Requisitos do projeto”, páginas 1–2. Esta revisão trata da construção, testes e publicação da dApp. Formulário sobre o problema, apresentação/slides e vídeo de testes ficam para depois da conclusão da aplicação e da hospedagem, conforme o escopo definido pelo usuário.

**Resultado atualizado em 03/12/2026: dApp publicada na Vercel, com contratos implantados em Sepolia.** Frontend modular, modifiers, criação de contratos, chamada factory → corrida, reação da interface aos eventos e testes estão implementados. Restam o ensaio público com duas carteiras e o registro das evidências. A factory de início direto já está implantada e exige republicação do frontend; consulte o status no início deste plano.

| Item do PDF | Exigência técnica | Situação atual | Ação e evidência necessárias |
| --- | --- | --- | --- |
| 1 — interface | Uma ou mais interfaces para interagir com o contrato. | Atendido localmente: frontend React/TypeScript com conexão de carteira, solicitação, ofertas, minhas corridas, detalhe e ciclo completo de transações. | Repetir o ciclo pela interface após implantar em Sepolia; preservar a separação entre apresentação, domínio e serviços nas revisões do design. |
| 1 — acesso HTTP | Acesso em máquina do Labgrad3 ou nuvem pública. Para este projeto, o usuário escolheu nuvem pública. | Atendido: site publicado em https://corres-dapp.vercel.app/, com configuração Vercel versionada e manifest público correspondente ao Sepolia. | Publicar o frontend em hospedagem pública HTTPS e validar acesso em outro computador. HTTPS atende ao acesso web solicitado. |
| 1 — blockchain | Implantar os contratos na rede de teste **Sepolia**. | Atendido: factory implantada em Sepolia, com manifest versionado e recibo/bytecode conferidos. O endereço atual é 0x41914c4051D2bB7abd715b03568C75770a268857 (protocolo 2). | Republicar o frontend com o novo manifest e registrar os hashes das corridas do ensaio. Outra testnet não substitui a rede exigida. |
| 1 — código | Disponibilizar todos os códigos via GitHub. | O usuário informa que o remoto acompanha o código local anterior. Os commits desta etapa são locais; a publicação da versão completa fica para a entrega. | Confirmar publicação e acesso ao código de contratos, frontend, testes, scripts e configuração sem segredos, na versão entregue. |
| 2 | Usar modifiers para verificações iniciais de funções. | Atendido por inspeção: `Ride.beforeDeadline` valida estado e prazo em `accept`, `start` e `complete`; `withdraw` usa `nonReentrant`. | Preservar os modifiers e demonstrar sua aplicação nos testes. Não é obrigatório que cada contrato declare um modifier próprio. |
| 3 | Emitir eventos **e capturá-los na interface, com reação observável**. | Atendido localmente: o frontend captura logs em novos blocos e atualiza o estado; testes de navegador com duas carteiras demonstram a reação sem recarga manual. | Preservar os testes de sincronização e repetir o ensaio com RPC e contratos de Sepolia. |
| 4 — criação | Contrato principal funcionar como factory e criar novos contratos. | Atendido por inspeção: `RideFactory.createRide` executa `new Ride` e encaminha o depósito. | Preservar teste de instâncias distintas e isolamento de estado e fundos. |
| 4 — chamada | Contrato principal fazer chamadas a um contrato criado por ele. | Atendido: `expireRide(address)` valida o registro e chama `Ride.expire()`. Testes e ensaio local comprovam a transação factory → corrida, com crédito e retirada pelo passageiro. | Preservar cobertura de origem, prazos, estados terminais, evento, isolamento e reembolso; integrar essa entrada ao frontend. |
| 5 | Utilizar ferramenta de testes unitários. | Atendido e executado: Hardhat/Mocha, com 26 testes passando para contratos, protocolo, deploy e administração. | Manter `npm test` reproduzível e adicionar cobertura das mudanças pendentes. A gravação do vídeo fica para a etapa posterior. |

Os requisitos acima são obrigatórios. A escolha de React/TypeScript/Vite, a divisão de diretórios, o provedor de hospedagem, a verificação no explorador e os testes adicionais de segurança são decisões de implementação e qualidade deste projeto; o PDF não impõe essas ferramentas específicas. Sua execução deve apoiar a entrega dos itens obrigatórios.

**Verificação inicial em 01/12/2026 (histórico):** após instalar as dependências declaradas, `npm test` compilou 12 arquivos Solidity e concluiu com **10 testes passando**. Não houve alteração nos contratos ou nos testes durante esta revisão. O resultado confirma a execução da ferramenta e dos casos existentes; não comprova frontend, captura de eventos na interface, chamada factory → corrida, implantação em Sepolia ou publicação em nuvem, que estavam pendentes naquela revisão.

**Validação da implementação em 02/12/2026:** 25 testes passando; ABIs exportadas e comparadas aos artefatos compilados; ensaio dos comandos reais contra nó Hardhat local com deploy, criação de corrida, expiração pela factory, retirada do passageiro e habilitação/repetição/revogação de motorista. O nó temporário foi encerrado após o ensaio. Não houve deploy público nem alteração de frontend ou hospedagem nesta etapa.

## Plano de execução técnica do backend — 02/12/2026

Escopo autorizado nesta etapa: expiração pela factory, testes dessa integração, contrato de integração com o frontend e preparação para Sepolia. Frontend, hospedagem, formulário, slides e vídeo seguem em paralelo ou em etapas posteriores. O deploy público exige configuração de RPC, carteira e saldo; preparar scripts não significa que os contratos já estejam publicados.

1. **Factory e testes — implementado e validado:** registrar cada instância em `isRide`; implementar `expireRide(address)` chamando `Ride.expire()`; testar todas as fases passíveis de expiração, prazo, estados terminais, origem da instância, evento, isolamento e retirada integral pelo passageiro. As demais ações continuam diretamente em `Ride`.
2. **Integração compartilhada — implementada e validada:** disponibilizar JSON versionado com zonas fictícias, enum de estados, moeda, prazos padrão, redes e schema EIP-712; gerar e versionar ABIs a partir dos artefatos compilados; documentar chamadas, eventos e atualização entre clientes. Não impor estrutura visual ao frontend em desenvolvimento.
3. **Preparação para Sepolia — implementada e ensaiada localmente:** configurar variáveis de ambiente, rede e credenciais; validar entradas, chain ID e saldo antes do deploy; produzir manifests por rede com ABIs, endereço, bloco, hash e identificação do código; fornecer habilitação/revogação administrativa reexecutável, validando rede, bytecode e administrador.
4. **Validação e commits locais:** executar os testes e um ensaio local dos scripts, documentar comandos e limites, registrar dependências reproduzíveis e separar os commits de plano, contratos e integração/deploy. Não incluir segredos nem enviar commits ao remoto nesta etapa.

Critério de conclusão desta etapa: expiração factory → corrida demonstrada nos testes, configuração de integração exportável sem frontend, deploy e administração ensaiados localmente e commits locais criados. A publicação efetiva em Sepolia e a validação da dApp em nuvem permanecem identificadas como entregas posteriores.

## Implementação inicial do frontend — 02/12/2026

Referência visual fornecida: [corrES — estudo de interface](https://corres-estudo-visual-rs.leftskunk8.chatgpt.site/). A implementação inicial preserva marca, cores, fontes e composição, com catálogo atual mantido por decisão do usuário: Centro (1), Campus (2), Estação (3) e Parque (4). O estudo publicado segue como referência para revisões com o designer; nesta etapa o trabalho é no repositório local.

- **Modularização:** `frontend/src/app` compõe providers e rotas; `components` contém elementos visuais; `features` separa solicitação, corridas, carteira, transações e ajuda; `domain` contém tipos e permissões; `services` concentra a blockchain e o acompanhamento; `config` valida implantação e isola exemplos; `styles` separa tokens, layout, corridas e modais.
- **Fluxo funcional:** criação financiada, descoberta/aceite, assinatura EIP-712 pelo passageiro, cópia/colagem pelo motorista, início, conclusão, cancelamento, expiração pela factory e retirada direta do crédito. Conta e rede da extensão atualizam as permissões; acompanhar uma transação enviada usa RPC fixo independente de trocas da carteira.
- **Sincronização:** consulta paginada dos eventos, leituras em um bloco consistente, checkpoint em memória confirmado somente após sucesso, detecção de reorganização e reconciliação após recarga. O relógio visual não altera estados nem libera ações antes do timestamp da rede.
- **Prévia para o designer:** `npm run frontend`, URL `http://127.0.0.1:5173/?demo=1`. Exemplos identificados, revisão de formulário e detalhes sem carteiras fictícias conectadas, transações simuladas ou transferências. Sem manifest no build, a interface fica nessa prévia; falha de RPC de uma implantação existente aparece como erro, sem trocar por exemplos.
- **Documentação:** o README contém comandos, mapa de responsabilidades, tabela de arquivos para cada tipo de alteração, variáveis públicas, comportamento de sincronização, confirmação e limitações. As fontes preservadas da referência têm licença e créditos no diretório público de fontes.
- **Validação:** 25 testes de backend, 19 testes de frontend e 4 cenários de navegador passando; TypeScript estrito, ESLint e build estático. Chrome validou desktop e viewport de 360 px, ciclo completo com duas carteiras, atualização entre clientes, autorização, pagamento, cancelamento, expiração e reembolso, recuperação do histórico e mudanças de conta/rede, inclusive durante transação pendente. As carteiras de teste são adaptadores EIP-1193 que executam operações nos contratos de um nó temporário isolado.

Publicação em nuvem, implantação real em Sepolia e ensaio com extensão/RPC públicos permanecem para a etapa de entrega. Slides, formulário e vídeo continuam fora desta implementação. A publicação inicial foi concluída em 03/12, conforme a atualização no início deste plano.

## Escopo da demonstração

- Duas carteiras distintas atuam como passageiro e motorista. Qualquer carteira pode solicitar corridas. Só carteiras habilitadas podem aceitar corridas de outras carteiras. O papel de cada participante é definido por corrida. Usar Hardhat local nos testes e Ethereum Sepolia na demonstração pública, com ETH de teste em ambos os ambientes. Sepolia é obrigatória pela especificação da disciplina, além de ser recomendada para aplicações na [documentação de redes do Ethereum](https://ethereum.org/developers/docs/networks/). Eventual indisponibilidade deve ser resolvida antes da entrega, sem substituir silenciosamente a rede exigida.
- A entrega pública compreende dois deploys: contratos na testnet e frontend em hospedagem estática HTTPS. O acesso dos avaliadores não pode depender de `localhost`, de um túnel temporário ou de um computador da equipe ligado.
- O passageiro escolhe a tarifa fixa e o motorista aceita exatamente esse valor. Se a oferta estiver baixa, o motorista pode ignorá-la. Uma nova oferta exige uma nova corrida.
- Usar zonas de origem e destino de um catálogo fictício. Mapas, GPS, endereços reais, tarifas dinâmicas, verificação de identidade, reputação, arbitragem e pagamentos em produção ficam para uma etapa posterior.
- O contrato valida se os IDs de origem e destino pertencem ao catálogo. Se os dois IDs forem iguais, o formulário avisa que a origem e o destino são a mesma zona e permite enviar a solicitação.

## Requisitos funcionais

| ID | Requisito | Critério de aceitação |
| --- | --- | --- |
| RF01 | Conectar carteira e validar a rede | A interface exibe a conta e só habilita transações na rede configurada. Trocar conta ou rede atualiza os dados e as ações disponíveis. |
| RF02 | Criar e financiar uma corrida em uma transação | A factory cria uma instância `Ride` com endereço próprio, passageiro, zonas, tarifa positiva em wei e prazo de aceite. O valor informado em `msg.value` deve ser igual à tarifa e é encaminhado à instância. |
| RF03 | Descobrir e aceitar ofertas | A interface oferece o aceite de corridas abertas dentro do prazo a motoristas habilitados. O contrato verifica a habilitação no aceite. O primeiro aceite válido registra um único motorista. O passageiro da corrida e um segundo motorista têm suas tentativas rejeitadas pelo contrato. |
| RF04 | Iniciar e finalizar | O motorista associado registra o início diretamente com `start()`, assinando a transação na própria carteira, sem autorização separada do passageiro. Com a corrida em andamento e dentro do prazo, o passageiro confirma a conclusão. O contrato credita a tarifa integral ao motorista. |
| RF05 | Cancelar e expirar | As transições da tabela abaixo creditam o reembolso integral ao passageiro. A liquidação por prazo vencido pode ser acionada por qualquer carteira, com o destinatário fixado pelo contrato. |
| RF06 | Retirar crédito | O beneficiário retira o valor creditado na instância da corrida. A interface distingue crédito disponível de valor já retirado e informa que a retirada exige uma transação. |
| RF07 | Consultar corridas e acompanhar status | Passageiro e motorista veem as corridas associadas à carteira, o estado, os prazos e as ações permitidas. A criação e as mudanças aparecem após confirmação e podem ser reconstruídas ao recarregar a página. |
| RF08 | Acessar o frontend público | A URL HTTPS abre em outro computador sem instalar o projeto. Sem carteira conectada, é possível consultar ofertas e instruções de uso. Operações de escrita solicitam conexão e a rede correta. |
| RF09 | Preparar participantes para a avaliação | A aplicação informa a testnet, ETH de teste e custos de gas. O visitante compartilha seu endereço por **Quero ser motorista**; o administrador habilita/revoga pela interface, assinando a transação na factory existente. A permissão confirmada atualiza as ações do participante. |
| RF10 | Consultar evidências na rede pública | A interface oferece links da factory, das corridas e das transações no explorador da rede configurada. O README registra URL do site, chain ID, factory, bloco de implantação e roteiro de avaliação. |
| RF11 | Expirar uma corrida por meio da factory | A factory registra as instâncias criadas em `isRide` e oferece `expireRide(address)`, que valida o registro e chama `Ride.expire()`. Qualquer carteira pode solicitar a expiração após o prazo; o crédito permanece destinado ao passageiro e é retirado diretamente em `Ride`. |

## Situação atual e lacunas identificadas

O repositório contém contratos, frontend funcional modular, ABIs e protocolo compartilhados, scripts de deploy e administração, lockfile e testes de backend/frontend/navegador. O ciclo foi validado localmente pela interface; o site e a factory já estão publicados. Falta executar e documentar o ensaio público completo com duas carteiras.

- **Frontend implementado:** interface inicial baseada na referência, com integração real configurável e prévia visual separada. Revisões com o designer serão feitas sobre componentes e tokens documentados.
- **Publicação concluída:** factory em Sepolia e frontend em https://corres-dapp.vercel.app/. A revisão de início direto usa a nova factory de Sepolia e será disponibilizada após publicar os commits e republicar o frontend. Repetir o ensaio com duas carteiras pela URL pública.
- **Chamada da factory implementada:** `isRide` registra as instâncias e `expireRide` delega a expiração. Os testes preservam as autorizações e a retirada direta pelo passageiro, além de rejeitar endereços externos e corridas já liquidadas.
- **Reação aos eventos validada localmente:** duas carteiras em perfis independentes atualizam a mesma corrida sem recarga manual. Repetir essa verificação na publicação em Sepolia.
- **Publicação da versão final pendente:** o remoto acompanha a versão anterior conforme informado pelo usuário. Esta etapa cria commits locais; incluir o frontend e publicar a versão completa posteriormente.
- **Acesso dos avaliadores:** habilitação de motoristas, disponibilidade de ETH de teste, RPC de leitura e hospedagem precisam fazer parte da entrega, com instruções reproduzíveis.
- **Testes adicionais a completar:** ciclo de vida, permissões, reembolso, falha de transferência, início exclusivo pelo motorista e rejeição no prazo exato, expiração via factory e ferramentas de deploy/administração estão cobertos. Permanecem melhorias fora desta etapa: reentrância adversarial, limites de prazo para conclusão/cancelamento e disputa com duas transações de aceite pendentes; o teste atual de primeiro aceite é sequencial.
- **Referências desatualizadas:** a implementação já está neste repositório. As etapas abaixo partem dele, sem exigir um novo diretório `final_project_blockchain`.

## Ciclo de vida da corrida

| Estado atual | Ação e condição | Novo estado e destino dos fundos |
| --- | --- | --- |
| Aberta | Uma carteira habilitada e diferente da do passageiro aceita antes do prazo de aceite. | Aceita. O depósito permanece na instância e começa o prazo de início. |
| Aberta | Passageiro cancela antes do prazo de aceite. | Cancelada. Crédito integral ao passageiro. |
| Aceita | Motorista associado chama `start()` antes do prazo de início. | Em andamento. O depósito permanece na instância e começa o prazo de conclusão. |
| Aceita | Motorista cancela antes do prazo de início. | Cancelada. Crédito integral ao passageiro. |
| Em andamento | Passageiro confirma antes do prazo de conclusão. | Concluída. Crédito integral ao motorista. |
| Aberta, Aceita ou Em andamento | Qualquer carteira aciona a expiração a partir do prazo aplicável. | Expirada. Crédito integral ao passageiro. |

Usar `block.timestamp < prazo` nas ações com prazo vigente e `block.timestamp >= prazo` para expirar. Na demonstração, o motorista tem 5 minutos após a criação para aceitar, 5 minutos após o aceite para iniciar e o passageiro tem 15 minutos após o início para confirmar a conclusão. Configurar essas três durações como parâmetros imutáveis da factory e exibi-las antes do depósito. Avançar o relógio da rede nos testes. Quando o prazo passar, a interface indica que já se pode solicitar a expiração. O estado e o crédito só mudam quando a transação é confirmada.

A confirmação pelo passageiro demonstra a regra de repasse, mas o contrato não verifica o deslocamento físico. Se o passageiro não confirmar uma corrida realizada, a expiração devolve o valor a ele. Essa regra mantém uma saída por prazo para os fundos e deixa o motorista exposto à falta de confirmação. Para uso real, seria necessário definir como tratar disputas e comprovar a prestação do serviço antes de adotar essa política.

## Contratos, eventos e interface

- **RideFactory** cria uma instância por solicitação e emite `RideCreated` com endereço da corrida e passageiro indexados. A criação e o encaminhamento do depósito são atômicos. Para a primeira versão, usar implantação direta da instância e medir o gas de criação.
- **Chamada factory → corrida** adiciona o registro `isRide` e a função `expireRide(address)`. Após validar o registro, a factory chama `Ride(ride).expire()`. A instância verifica prazo e estado e credita o passageiro. O evento `RideExpired` é emitido no endereço da corrida. Uma chamada rejeitada reverte a transação inteira. Não encaminhar aceite, início, conclusão, cancelamento ou retirada, pois na instância o `msg.sender` seria a factory.
- **Habilitação de motoristas** usa uma lista na factory. Na demonstração, a conta de implantação habilita e revoga carteiras manualmente. Cada mudança emite um evento. A instância verifica a habilitação no aceite. O painel da interface permite ao administrador chamar `setDriver` sem editar o `.env`. A revogação impede novos aceites e preserva as permissões nas corridas já aceitas.
- **Início direto** usa `start()` sem argumentos, enviado pela carteira do motorista associado. O contrato verifica remetente, estado aceito e prazo. O evento `RideStarted` abre o prazo de conclusão. A confirmação final e a liberação do pagamento continuam exclusivas do passageiro.
- **Ride** armazena participantes, tarifa, zonas, prazos, estado e crédito. Autoriza ações por conta e estado. Emite `RideAccepted` com o motorista indexado, eventos de início, conclusão, cancelamento e expiração, e um evento de retirada com beneficiário e valor. Eventos de liquidação indicam beneficiário e valor creditado.
- **Segurança e integridade** exigem exatamente uma destinação por corrida. A retirada reduz o crédito antes da transferência, protege contra reentrância e preserva o crédito se a transferência falhar. Usar a tarifa contabilizada no depósito para liquidar, mesmo se o saldo bruto do contrato divergir. Nenhuma conta administrativa pode redirecionar a tarifa.
- **Descoberta e sincronização** começam nos logs da factory desde o bloco da implantação. O front consulta apenas instâncias criadas pela factory configurada e lê seus estados para montar listas e validar as ações exibidas. Na testnet, consultar logs em intervalos de blocos limitados, com paginação, deduplicação e retomada após falha de RPC. Eventos e recibos confirmados acionam novas leituras. Recarregar, reconectar ou trocar de conta reconcilia os dados com a rede. Esta abordagem atende ao volume pequeno de uma demonstração.
- **Vencimento e expiração** aparecem em dois momentos na interface. A passagem do prazo torna a expiração disponível e a interface reavalia essa condição ao consultar o timestamp de novos blocos. Após a confirmação da transação de expiração, o evento da corrida aciona a atualização do estado e do crédito de reembolso.
- **Interface** oferece conexão de carteira, formulário de criação, lista de ofertas, seção de minhas corridas e detalhe com status, prazo, tarifa e retirada. Exibe assinatura pendente, confirmação, rejeição e falhas como oferta já aceita. Mostra os valores usando as unidades da moeda e converte para wei sem aritmética de ponto flutuante.
- **Dados públicos** incluem carteiras, valores, horários e zonas fictícias. Evitar dados pessoais, coordenadas, endereços residenciais e texto livre nos contratos e eventos.

## Frontend funcional e estrutura implementada

O frontend usa React, TypeScript, Vite e ethers 5 no workspace `frontend/`, com Node.js 22.12 ou superior. O lockfile é único na raiz. Comandos de execução, build e testes estão no README, junto do mapa de módulos para manutenção.

```text
frontend/
  src/
    app/          # composição da aplicação e navegação
    components/   # controles, cartões, mensagens e estados reutilizáveis
    features/
      wallet/     # conexão, rede e conta
      drivers/    # solicitação por endereço e painel administrativo de habilitação
      rides/      # ofertas, minhas corridas, detalhe, ações e sincronização
      booking/    # formulário e cartaz de solicitação
      transactions/ # revisão e acompanhamento de operações
      help/       # instruções de uso
    domain/       # tipos, permissões e conversões monetárias
    services/     # acesso aos contratos, eventos e transações
    config/       # configuração pública e exemplos isolados; catálogo vem de shared/
    styles/       # estilos e regras responsivas
```

Separar apresentação, acesso à blockchain e configuração. As telas não devem duplicar a lógica de montagem dos contratos, conversão monetária ou consulta de eventos. O estado on-chain é a fonte de verdade; armazenamento local pode acelerar consultas, mas não deve ser necessário para recuperar corridas ou saldos.

### Telas e interações mínimas

1. **Entrada e carteira:** explicar o protótipo, a rede e os passos de avaliação. Exibir conexão, conta, saldo e habilitação como motorista. Tratar ausência de extensão e rede incorreta; a troca de rede depende da aprovação na carteira. A consulta pública usa RPC de leitura independente da carteira.
2. **Nova corrida:** selecionar as quatro zonas fictícias por nomes e IDs consistentes com o contrato, informar tarifa, visualizar prazos e confirmar depósito e gas. Validar valor positivo, precisão e saldo para tarifa mais gas estimado. Usar `parseEther`/`formatEther` e `BigNumber`, sem conversão monetária por `Number`.
3. **Ofertas:** listar corridas abertas, tarifa, zonas e prazo restante. Explicar por que o aceite está indisponível para passageiro da própria corrida, carteira não habilitada ou oferta vencida.
4. **Minhas corridas e detalhe:** filtrar pelo participante, exibir contrato, estado, participantes, prazos, transações e crédito. Disponibilizar aceite, cancelamento, início direto, conclusão, expiração e retirada conforme a tabela de transições. Somente o motorista associado pode enviar `start()`; não há campo de código ou assinatura adicional.
5. **Ajuda para avaliação:** instruções para obter ETH de teste e habilitação de motorista, executar os cenários e verificar resultados no explorador. Consulta é aberta; atuar como motorista mantém a habilitação administrativa prevista no contrato.

### Requisitos de qualidade da interface

- Layout legível em desktop e em viewport de 360 px, sem rolagem horizontal nos fluxos principais. A validação com carteira cobre inicialmente navegador desktop com extensão compatível; uso transacional em navegador móvel depende de suporte específico e não é presumido pelo layout responsivo.
- Formulários com rótulos, navegação por teclado, foco visível e estados que não dependam apenas de cor. Informar carregamento, ausência de corridas, falha de leitura e possibilidade de tentar novamente.
- Distinguir solicitação de assinatura, envio de transação, inclusão em bloco, confirmação e falha. Após pelo menos uma confirmação, reler o contrato; não tratar envio como sucesso nem inclusão como finalização irreversível. Desabilitar envio duplicado enquanto houver operação pendente e disponibilizar o hash assim que existir.
- Explicar rejeição na carteira, saldo insuficiente, RPC indisponível, transação revertida, oferta já aceita e prazo vencido. Ao mudar conta ou rede, descartar leituras antigas, remover listeners anteriores e recalcular as permissões.
- Consultar novos blocos para avaliar os prazos on-chain. Uma contagem regressiva visual não deve marcar corrida como expirada nem creditar reembolso antes da transação correspondente.
- Implementar verificação de tipos, lint e build. Testar a integração dos fluxos críticos com provedor controlado e validar a experiência real com duas carteiras independentes.
- Demonstrar a reação aos eventos com dois navegadores ou perfis independentes: manter a oferta aberta na tela do passageiro, aceitar pela carteira do motorista e observar a atualização automática da primeira tela. O gatilho deve ser a captura de eventos da rede, com novas leituras do contrato; atualizar apenas após transações enviadas pelo próprio cliente não comprova o item 3 do PDF.

## Deploy público e operação da demonstração

### Contratos na testnet

- Adicionar configuração de Sepolia no Hardhat e um comando `deploy:sepolia`, preservando `deploy:local`. Obter RPC e chave da conta de implantação por variáveis de ambiente; fornecer `.env.example` sem valores secretos e ignorar arquivos de segredo no Git. Não reutilizar as chaves públicas de desenvolvimento do Hardhat na testnet.
- Adaptar `scripts/deploy.js` para validar a rede selecionada, o chain ID esperado, saldo para gas, parâmetros de prazo e endereços de motoristas informados explicitamente. Na testnet, não pressupor que o RPC disponibiliza uma segunda conta desbloqueada.
- Exportar um manifest por rede com chain ID, endereço da factory, bloco e hash da implantação, ABIs, durações e referência da versão do código. Consumir o mesmo manifest no frontend. Publicar o manifest da testnet; manter a configuração local separada para não substituir acidentalmente a pública.
- Verificar o código-fonte da factory no explorador com os mesmos parâmetros do compilador, otimização e argumentos. Registrar também como verificar uma instância `Ride` de demonstração. Conferir bytecode no endereço configurado antes de gerar a versão pública do frontend.
- Preservar inicialmente os prazos de 5/5/15 minutos e medir sua adequação no ensaio público, considerando espera por blocos e assinaturas. Se necessário, ajustar parâmetros e implantar outra factory antes de divulgar a URL definitiva. Na testnet, esperar o prazo real; avanço artificial de tempo fica restrito aos testes locais.
- Habilitar os motoristas de avaliação por script administrativo documentado e reexecutável. Informar no site e no README o procedimento e a antecedência necessária para cadastrar um endereço público. A chave administrativa nunca é distribuída aos avaliadores nem incorporada ao front.

### Hospedagem do frontend

- Hospedagem escolhida pelo usuário em 03/12/2026: **Vercel**. Configuração versionada em `vercel.json`, com raiz do repositório, instalação dos workspaces e saída `frontend/dist`. O build de entrega (`frontend:release`) exige manifest Sepolia válido antes de executar tipos, lint, testes e build. O entregável é uma URL HTTPS estável durante o período de avaliação, registrada no README. O deploy em Sepolia e a publicação inicial do site foram concluídos; o ensaio público completo permanece pendente.
- Configurar o `base` do Vite para o caminho publicado e usar navegação por hash para detalhes de corridas, permitindo abrir links e recarregar sem depender de regras de reescrita do servidor. Links internos e recursos devem funcionar a partir da URL final.
- Publicar somente após testes dos contratos, verificações de tipos/lint e build do frontend passarem. Produzir o artefato estático com o manifest da testnet; disponibilizar a versão anterior do site para recuperação em caso de falha. Republicar o front não altera os contratos já implantados.
- Usar um RPC HTTPS acessível no navegador para leitura sem carteira, validando CORS, limites de logs e comportamento em indisponibilidade. Transações e assinaturas são autorizadas pela carteira do usuário. O site não precisa de backend próprio para o volume da demonstração.
- Tratar a configuração do frontend como pública: chain ID, ABIs, endereços, explorador e endpoint destinado ao navegador podem estar no build. Chaves privadas e credenciais privadas de RPC ou explorador ficam fora dele; [variáveis `VITE_*` são expostas no bundle](https://vite.dev/guide/env-and-mode). Se o provedor exigir segredo de servidor, escolher um endpoint adequado ao cliente ou planejar um proxy antes da publicação.

### Acesso de pares e avaliadores

Documentar instalação/conexão da carteira compatível, seleção da rede, faucet disponível, saldo para tarifa e gas, habilitação do motorista e execução do roteiro com duas contas. Verificar o faucet e preparar saldo de teste nas carteiras do ensaio antes da apresentação. A habilitação manual é uma dependência operacional explícita; não prometer aceite imediato para qualquer visitante.

Manter site, RPC e configuração dos contratos disponíveis durante o período de avaliação. Registrar a versão avaliada e avisar no README se uma nova implantação alterar o endereço da factory. Conservar os manifests antigos para consultar evidências, pois uma nova factory não migra corridas nem créditos da anterior.

## Evolução da finalização

Avaliar a confirmação do motorista combinada com posições recentes dos dois dispositivos na área de destino. As posições ficam fora da blockchain e servem como evidência complementar. Antes de condicionar o pagamento a essa regra, definir quem valida a chegada e como lidar com localização imprecisa, simulada, indisponível ou divergente.

## Reaproveitamento do projeto Turing

Aproveitar a estrutura de testes Solidity em Hardhat, a conexão React com carteira e as telas de estados de transação quando a referência estiver disponível. O deploy já gera manifests por rede e ABIs em `shared/abi`; consumir esses artefatos no frontend. O padrão de consulta e escuta de eventos em `frontend/src/components/Dapp.js` do projeto Turing serve de referência para atualizar várias instâncias, sem concentrar toda a nova interface em um único componente. A lógica de votação, cadastro administrativo, ranking e emissão do ERC-20 pertence ao domínio Turing. O andamento não deve depender da disponibilidade do repositório de referência.

## Ordem de implementação neste repositório

O plano descreve trabalho pendente, não uma declaração de que o frontend ou a publicação já foram realizados. Cada etapa termina com uma entrega verificável antes da próxima.

| Etapa | Trabalho | Entrega e condição de conclusão |
| --- | --- | --- |
| 1. Consolidar contratos e testes | Implementar RF11, executar a suíte existente, transformar lacunas da tabela de transições em testes e revisar assinaturas, retirada e isolamento entre instâncias. Fixar dependências e comandos reproduzíveis. | Testes passando, chamada factory → corrida comprovada, casos críticos cobertos e gas de criação medido. |
| 2. Preparar configuração e deploy | Separar ambientes, adaptar scripts, gerar manifests e documentar habilitação de motoristas. Preparar conta e saldo na testnet. | Deploy local reproduzível e configuração pública sem segredos, pronta para o frontend. |
| 3. Frontend local implementado | Telas, componentes, domínio, serviços, carteira e eventos separados; guia de manutenção e testes automatizados. | Fluxo completo validado na rede local com duas carteiras, reação a eventos, recuperação após recarga, erros, tipos/lint/build e responsividade. |
| 4. Integrar com testnet | Implantar e verificar contratos, habilitar motoristas e usar o manifest público no frontend. | Uma corrida concluída e retirada, uma cancelada e reembolsada e uma expirada e reembolsada na testnet, usando duas carteiras. |
| 5. Publicar frontend e ensaiar avaliação | Configurar hospedagem e pipeline, publicar o build e executar o roteiro na URL final em outro computador. | URL HTTPS acessível, leitura sem carteira, operações com carteiras dos participantes e links do explorador funcionando. |
| 6. Entregar código, evidências e documentação técnica | Publicar todo o código no GitHub; atualizar README, registrar versão, endereços, hashes e custos; conferir disponibilidade durante a avaliação. | Código acessível aos avaliadores e roteiro reproduzível com as instruções e o procedimento de habilitação. Formulário, slides/apresentação e vídeo ficam fora desta etapa de construção. |

## Critérios de entrega

- Conferir cada item da matriz de conformidade do PDF: interface web em nuvem pública, contratos em Sepolia, código completo no GitHub, modifiers, eventos com reação na interface, criação e chamada factory → corrida e execução de testes unitários.
- Criar duas corridas e demonstrar que aceitar ou liquidar uma não altera os fundos nem o estado da outra.
- Demonstrar que uma corrida concluída credita e paga ao motorista exatamente o valor depositado, sem comissão. Conferir o gas à parte. Cancelamento e expiração devolvem o mesmo valor ao passageiro.
- Testar aceite concorrente, autoaceite, aceite sem habilitação, revogação antes e depois do aceite, início por passageiro ou motorista de outra corrida, chamada por terceiro, valor incorreto, instante exato do vencimento, dupla liquidação, dupla retirada e falha no recebimento. Em caso de transferência rejeitada, confirmar que o crédito permanece disponível.
- Conferir que as duas carteiras exibem o mesmo estado após confirmação e que a interface recupera o histórico, reage à troca de conta e explica o erro quando uma ação já perdeu a validade.
- Entregar o frontend com as telas e critérios de qualidade definidos acima. Confirmar início direto pelo motorista e conclusão pelo passageiro na própria interface, sem troca de código, console ou chamadas manuais aos contratos.
- Disponibilizar contratos na testnet e site por URL HTTPS; testar a URL em outro computador, sem nó local. Demonstrar leitura sem carteira e instruções claras de conexão, rede e habilitação.
- Registrar no README o chain ID, factory, bloco, versão, URL pública, explorador, instruções de faucet e procedimento de habilitação de motorista. Disponibilizar manifest público e código-fonte verificado da factory e de uma corrida de referência.
- Registrar hashes e evidências dos três cenários públicos, incluindo retirada efetiva do pagamento ou reembolso. Medir gas e custo em ETH de teste separadamente da tarifa. Testes locais continuam cobrindo os estados e limites que não precisam ser repetidos integralmente na testnet.
- Confirmar que o artefato publicado não contém chaves privadas ou credenciais privadas e que o build público usa a rede e a factory da entrega. Disponibilidade do site e do RPC durante a avaliação faz parte da conclusão.

As próximas entregas são publicar a revisão de marca/painel de motoristas no frontend, preparar participantes e corridas em Sepolia e executar os cenários de pagamento, cancelamento e expiração com retirada de créditos pela URL pública. A revisão de design pode continuar sobre os componentes e tokens documentados. A revisão de arquitetura usa a tabela de transições para conferir permissões, prazos e saídas dos fundos; a entrega técnica só fica concluída depois do frontend funcional, publicação do código no GitHub e validação pela URL pública com contratos em Sepolia. Formulário, apresentação/slides e vídeo serão tratados posteriormente.
