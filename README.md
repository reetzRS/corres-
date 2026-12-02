# Corridas P2P

Protótipo de solicitação e pagamento de corridas com ETH de teste. Cada corrida tem seu próprio contrato e retém a tarifa até o passageiro confirmar a conclusão ou até haver cancelamento ou expiração.

## Executar localmente

Com Node.js 22 ou superior e npm, instale as dependências fixadas no lockfile e execute a suíte de testes.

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
3. O motorista tem até 5 minutos após o aceite para iniciar com uma autorização de embarque EIP-712 assinada pelo passageiro. O domínio é `Ride`, versão `1`, com ID da rede e endereço da instância. O tipo é `StartRide(address driver,uint256 deadline)`; o prazo vem da instância.
4. Após o início, o passageiro tem até 15 minutos para confirmar. A confirmação credita ao motorista a tarifa integral. O passageiro pode cancelar enquanto a oferta está aberta, e o motorista pode cancelar depois do aceite e antes do início, dentro dos respectivos prazos.
5. A partir do prazo vigente, qualquer carteira pode chamar `RideFactory.expireRide(endereco)` para expirar uma corrida criada por essa factory. Ela valida `isRide(endereco)` e chama `Ride.expire()` na mesma transação. A instância continua verificando prazo e estado, credita o passageiro e emite `RideExpired` em seu próprio endereço. Chamar `Ride.expire()` diretamente também continua permitido.
6. Cancelamento e expiração creditam a tarifa ao passageiro. O beneficiário chama `Ride.withdraw()` diretamente para receber o crédito em uma transação separada. A factory não recebe a tarifa e não pode redirecionar o crédito. Aceite, início, conclusão e cancelamento também permanecem diretamente na corrida: numa chamada encaminhada pela factory, `msg.sender` seria o endereço dela.

O vencimento do prazo não executa transações automaticamente. Na demonstração, se o passageiro não confirmar uma corrida realizada, a expiração também o reembolsa; essa política não resolve disputas sobre prestação do serviço.

## Integração com o frontend

A estrutura visual do frontend pode ser desenvolvida independentemente. Os arquivos de integração são:

| Arquivo | Conteúdo |
| --- | --- |
| `shared/protocol.json` | Zonas fictícias com IDs de 1 a 4, estados numéricos, moeda, prazos padrão, redes e schema EIP-712. Os nomes das zonas são rótulos de demonstração; os IDs são os valores usados no contrato. |
| `shared/abi/RideFactory.json` | ABI compilada da factory, incluindo `isRide` e `expireRide`. |
| `shared/abi/Ride.json` | ABI compilada da corrida e seus eventos. |
| `deployments/<rede>.json` | Endereço, bloco inicial para consulta dos logs, rede, prazos efetivos e ABIs daquela implantação. Os valores do contrato/manifest prevalecem sobre os prazos padrão. |

`npm run export:contracts` regenera as ABIs sem realizar deploy. A suíte verifica se as ABIs versionadas correspondem aos contratos compilados e se o schema EIP-712 permite iniciar uma corrida. Ao mudar os contratos, regenere as ABIs, execute os testes e publique uma nova factory antes de atualizar o manifest usado pela interface. Não combine um endereço antigo com uma ABI nova incompatível.

Para conectar, valide o chain ID da carteira contra o manifest. Instancie a factory com `factoryAddress` e sua ABI. Descubra as corridas por `RideCreated` a partir de `deploymentBlock`, consultando intervalos de blocos limitados. Use somente endereços dessa factory, reconciliando o resultado com o estado atual das instâncias. O registro `isRide` pode confirmar a origem de uma instância. Uma nova factory não migra corridas nem créditos de implantações anteriores.

A assinatura de embarque usa os dados da corrida aceita. Exemplo com ethers 5, após validar rede, estado e conta do passageiro:

```js
const schema = protocol.boardingAuthorization;
const domain = {
  ...schema.domain,
  chainId: manifest.chainId,
  verifyingContract: ride.address,
};
const value = {
  driver: await ride.driver(),
  deadline: await ride.deadline(),
};
const signature = await passengerSigner._signTypedData(domain, schema.types, value);
// O motorista recebe a assinatura e executa ride.connect(driverSigner).start(signature).
```

Assinar não envia transação nem paga gas. A autorização só funciona na rede, corrida, motorista e prazo assinados. Converta tarifas com `ethers.utils.parseEther` e exiba com `formatEther`, sem usar ponto flutuante. `credit` é um valor disponível para retirada; não significa que o ETH já chegou à carteira.

| Evento | Endereço emissor | Reação esperada da interface |
| --- | --- | --- |
| `RideCreated` | Factory | Descobrir a instância, ler seus dados e incluí-la nas listas pertinentes. |
| `DriverStatusChanged` | Factory | Consultar novamente a habilitação e recalcular os aceites permitidos. |
| `RideAccepted`, `RideStarted` | Corrida | Atualizar participantes, estado, prazo e ações. |
| `RideCompleted`, `RideCancelled`, `RideExpired` | Corrida | Atualizar estado, beneficiário e crédito disponível. |
| `CreditWithdrawn` | Corrida | Atualizar o crédito e indicar a retirada confirmada. |

Capture os eventos por listeners ou polling dos logs, inclusive quando a transação foi enviada por outro cliente. O evento de expiração é emitido pela corrida mesmo quando a transação foi enviada à factory. Não dependa apenas de eventos decodificados com a ABI da factory no recibo: use a ABI de `Ride` para seus logs. Após confirmação, releia o estado; trate reorganizações e descarte listeners e dados antigos ao trocar conta ou rede. Consulte timestamps de novos blocos para determinar quais prazos venceram.

Ensaio de integração: abrir dois perfis de navegador, criar a corrida como passageiro e aceitar como motorista no outro perfil. A primeira tela deve mudar sem recarga manual. Repetir para expiração pela factory e retirada direta do crédito pelo passageiro. Esse ensaio da interface permanece pendente até a integração do frontend.

## Preparar e implantar em Sepolia

O projeto exige Sepolia, chain ID `11155111`. Os scripts estão preparados; este repositório ainda não contém uma implantação pública. Crie `.env` a partir de `.env.example` e configure:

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

O plano completo está em [implementation-plan.md](implementation-plan.md). Frontend, hospedagem em nuvem e implantação efetiva em Sepolia seguem como próximas entregas; formulário, apresentação e vídeo ficam para depois.
