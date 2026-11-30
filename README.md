# Corridas P2P

Protótipo de solicitação e pagamento de corridas com ETH de teste. Cada corrida tem seu próprio contrato e retém a tarifa até o passageiro confirmar a conclusão ou até haver cancelamento ou expiração.

## Executar localmente

Com Node.js 22 e npm, instale as dependências e execute a suíte de testes.

```sh
npm install
npm test
```

Para manter uma rede aberta para a demonstração, execute `npm run node` em um terminal. Em outro, execute `npm run deploy:local`. O deploy escreve `deployment.localhost.json` com o endereço da factory, o bloco da implantação, o ID da rede e as ABIs dos contratos. A primeira conta do Hardhat administra a habilitação dos motoristas. O script habilita a segunda conta como motorista de demonstração.

Recarregar um cliente preserva as corridas enquanto o nó estiver rodando. Ao encerrar e iniciar o nó novamente, execute o deploy para criar uma nova factory na rede local.

## Fluxo dos contratos

1. O passageiro chama `RideFactory.createRide` com origem, destino e tarifa em wei, enviando a mesma tarifa em ETH. Os IDs válidos são de 1 a 4 e podem coincidir.
2. Uma carteira habilitada e distinta do passageiro aceita em até 5 minutos.
3. O motorista tem até 5 minutos após o aceite para iniciar com uma autorização de embarque EIP-712 assinada pelo passageiro. O domínio é `Ride`, versão `1`, com ID da rede e endereço da instância. O tipo é `StartRide(address driver,uint256 deadline)`; o prazo vem da instância.
4. Após o início, o passageiro tem até 15 minutos para confirmar. A confirmação credita ao motorista a tarifa integral. O passageiro pode cancelar enquanto a oferta está aberta, e o motorista pode cancelar depois do aceite e antes do início, dentro dos respectivos prazos.
5. A partir do prazo vigente, qualquer carteira pode expirar uma corrida pendente. Cancelamento e expiração creditam a tarifa ao passageiro. O beneficiário chama `withdraw` para receber o crédito em uma transação separada.

A primeira etapa inclui os contratos, o deploy local e os testes. A interface de carteira será integrada em uma etapa posterior.
