import { BigNumber, Contract, constants, providers, utils, type ContractTransaction, type Signer } from 'ethers';
import protocol from '../../../shared/protocol.json';
import { decodeState, sameAddress } from '../domain/rides';
import { normalizeDriverAddress } from '../domain/drivers';
import type { ChainEvent, Deployment, NewRide, Ride, RideAction, RideSnapshot } from '../domain/types';

interface CreatedRide { address: string; id: number; event: ChainEvent }
const BLOCK_RANGE = 1000;

async function inBatches<T, R>(items: T[], mapper: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = [];
  for (let index = 0; index < items.length; index += 6) results.push(...await Promise.all(items.slice(index, index + 6).map(mapper)));
  return results;
}

/** Only this adapter knows ethers contracts. Views receive serializable domain values. */
export class RideGateway {
  readonly provider: providers.JsonRpcProvider;
  private readonly factory: Contract;
  private readonly rideInterface: utils.Interface;
  private created = new Map<string, CreatedRide>();
  private events: ChainEvent[] = [];
  private cursor = -1;
  private cursorHash: string | null = null;

  constructor(readonly deployment: Deployment, endpoint: string) {
    this.provider = new providers.JsonRpcProvider(endpoint);
    this.provider.pollingInterval = 4000;
    this.factory = new Contract(deployment.factoryAddress, deployment.factoryAbi, this.provider);
    this.rideInterface = deployment.rideAbi instanceof utils.Interface ? deployment.rideAbi : new utils.Interface(deployment.rideAbi);
  }

  watch(listener: () => void) {
    this.provider.on('block', listener);
    return () => { this.provider.off('block', listener); };
  }

  async snapshot(account: string | null): Promise<RideSnapshot> {
    if ((await this.provider.getNetwork()).chainId !== this.deployment.chainId) throw new Error('O RPC está conectado a outra rede. Confira a configuração pública.');
    const head = await this.provider.getBlock('latest');
    if (!head) throw new Error('A rede ainda não retornou um bloco.');
    const code = await this.provider.getCode(this.factory.address, head.number);
    if (code === '0x' || utils.keccak256(code) !== this.deployment.runtimeCodeHash) throw new Error('A factory não corresponde ao manifest. Após reiniciar o nó local, execute um novo deploy e recarregue a página.');
    const origin = await this.provider.getBlock(this.deployment.deploymentBlock);
    if (!origin || origin.hash !== this.deployment.deploymentBlockHash) throw new Error('A implantação não pertence ao histórico atual da rede. Atualize o manifest.');

    const previous = this.cursor >= 0 && this.cursor <= head.number ? await this.provider.getBlock(this.cursor) : null;
    const reset = this.cursor >= 0 && (!previous || previous.hash !== this.cursorHash);
    const created = reset ? new Map<string, CreatedRide>() : new Map(this.created);
    const events = reset ? [] : [...this.events];
    const first = reset || this.cursor < 0 ? this.deployment.deploymentBlock : this.cursor + 1;
    for (let fromBlock = first; fromBlock <= head.number; fromBlock += BLOCK_RANGE) {
      const toBlock = Math.min(head.number, fromBlock + BLOCK_RANGE - 1);
      const factoryLogs = await this.provider.getLogs({ address: this.factory.address, fromBlock, toBlock });
      for (const log of factoryLogs) {
        const parsed = this.factory.interface.parseLog(log);
        const event: ChainEvent = { name: parsed.name, address: log.address, transactionHash: log.transactionHash, blockNumber: log.blockNumber, logIndex: log.logIndex };
        if (parsed.name === 'RideCreated') {
          event.rideAddress = utils.getAddress(parsed.args.ride);
          if (!created.has(event.rideAddress)) created.set(event.rideAddress, { address: event.rideAddress, id: created.size + 1, event });
        }
        events.push(event);
      }
      const rideLogs = await inBatches([...created.keys()], (address) => this.provider.getLogs({ address, fromBlock, toBlock }));
      for (const logs of rideLogs) {
        for (const log of logs) {
          const parsed = this.rideInterface.parseLog(log);
          events.push({ name: parsed.name, address: log.address, rideAddress: log.address, transactionHash: log.transactionHash, blockNumber: log.blockNumber, logIndex: log.logIndex });
        }
      }
    }

    const overrides = { blockTag: head.number };
    const rides = await inBatches([...created.values()], async (item): Promise<Ride> => {
      const contract = new Contract(item.address, this.deployment.rideAbi, this.provider);
      const [passenger, driver, origin, destination, fare, credit, beneficiary, state, deadline] = await Promise.all([
        contract.passenger(overrides), contract.driver(overrides), contract.origin(overrides), contract.destination(overrides),
        contract.fare(overrides), contract.credit(overrides), contract.beneficiary(overrides), contract.state(overrides), contract.deadline(overrides),
      ]);
      return {
        id: item.id, address: item.address, passenger, driver: driver === constants.AddressZero ? null : driver,
        origin, destination, fareWei: fare.toString(), creditWei: credit.toString(),
        beneficiary: beneficiary === constants.AddressZero ? null : beneficiary,
        state: decodeState(state), deadline: deadline.toNumber(),
        history: events.filter((event) => sameAddress(event.rideAddress, item.address)).sort((a, b) => a.blockNumber - b.blockNumber || a.logIndex - b.logIndex),
      };
    });
    const [balance, enabled, administrator, acceptWindow, startWindow, completionWindow] = await Promise.all([
      account ? this.provider.getBalance(account, head.number) : BigNumber.from(0),
      account ? this.factory.isDriver(account, overrides) : false,
      this.factory.administrator(overrides),
      this.factory.acceptWindow(overrides), this.factory.startWindow(overrides), this.factory.completionWindow(overrides),
    ]);
    // Commit checkpoints only after every query succeeds; retries cannot skip failed ranges.
    this.created = created;
    this.events = events;
    this.cursor = head.number;
    this.cursorHash = head.hash;
    return {
      rides: rides.sort((a, b) => b.id - a.id), administrator, account, balanceWei: balance.toString(), isDriver: enabled,
      blockNumber: head.number, blockTimestamp: head.timestamp, windows: { acceptWindow, startWindow, completionWindow },
    };
  }

  async driverStatus(address: string): Promise<boolean> {
    return this.factory.isDriver(normalizeDriverAddress(address));
  }

  async setDriver(signer: Signer, address: string, enabled: boolean): Promise<ContractTransaction> {
    const target = normalizeDriverAddress(address);
    if (!sameAddress(await this.factory.administrator(), await signer.getAddress())) {
      throw new Error('Somente a carteira administradora da factory pode alterar a habilitação.');
    }
    if (await this.factory.isDriver(target) === enabled) {
      throw new Error(`A carteira já está ${enabled ? 'habilitada' : 'sem habilitação'}. Nenhuma transação foi enviada.`);
    }
    return this.factory.connect(signer).setDriver(target, enabled);
  }

  async create(signer: Signer, data: NewRide): Promise<ContractTransaction> {
    const factory = this.factory.connect(signer);
    const options = { value: data.fareWei };
    const gas = await factory.estimateGas.createRide(data.origin, data.destination, data.fareWei, options);
    const fees = await this.provider.getFeeData();
    const cost = gas.mul(fees.maxFeePerGas || fees.gasPrice || 0).add(data.fareWei);
    if ((await this.provider.getBalance(await signer.getAddress())).lt(cost)) throw new Error('Saldo insuficiente para o depósito e o gas estimado.');
    return factory.createRide(data.origin, data.destination, data.fareWei, options);
  }

  async act(signer: Signer, ride: Ride, action: RideAction, signature?: string): Promise<ContractTransaction> {
    if (!await this.factory.isRide(ride.address)) throw new Error('A corrida não pertence à factory configurada.');
    if (action === 'expire') return this.factory.connect(signer).expireRide(ride.address);
    const contract = new Contract(ride.address, this.deployment.rideAbi, signer);
    if (action === 'start') {
      if (!signature || !utils.isHexString(signature, 65)) throw new Error('Cole uma autorização EIP-712 válida, com 65 bytes.');
      return contract.start(signature);
    }
    return contract[action]();
  }

  async authorize(signer: providers.JsonRpcSigner, ride: Ride): Promise<string> {
    const contract = new Contract(ride.address, this.deployment.rideAbi, this.provider);
    const [passenger, driver, deadline, state] = await Promise.all([contract.passenger(), contract.driver(), contract.deadline(), contract.state()]);
    const block = await this.provider.getBlock('latest');
    if (!sameAddress(passenger, await signer.getAddress()) || state !== protocol.states.Accepted || block.timestamp >= deadline.toNumber()) {
      throw new Error('Somente o passageiro pode autorizar uma corrida aceita dentro do prazo.');
    }
    const schema = protocol.boardingAuthorization;
    return signer._signTypedData({ ...schema.domain, chainId: this.deployment.chainId, verifyingContract: ride.address }, schema.types, { driver, deadline });
  }
}
