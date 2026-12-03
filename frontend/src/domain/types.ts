import type { ContractInterface } from 'ethers';
import protocol from '../../../shared/protocol.json';

export type NetworkName = keyof typeof protocol.networks;
export type RideState = keyof typeof protocol.states;
export type RideAction = 'accept' | 'start' | 'complete' | 'cancel' | 'expire' | 'withdraw';
export type Windows = typeof protocol.defaultWindows;

export interface Deployment {
  schemaVersion: number;
  protocolSchemaVersion: number;
  network: NetworkName;
  chainId: number;
  factoryAddress: string;
  deploymentBlock: number;
  deploymentBlockHash: string;
  deploymentTransactionHash: string;
  runtimeCodeHash: string;
  factoryAbi: ContractInterface;
  rideAbi: ContractInterface;
  explorerUrl: string | null;
}

export interface ChainEvent {
  name: string;
  address: string;
  rideAddress?: string;
  transactionHash: string;
  blockNumber: number;
  logIndex: number;
}

/** Monetary values stay as integer wei strings across all presentation boundaries. */
export interface Ride {
  id: number;
  address: string;
  passenger: string;
  driver: string | null;
  origin: number;
  destination: number;
  fareWei: string;
  creditWei: string;
  beneficiary: string | null;
  state: RideState;
  deadline: number;
  history: ChainEvent[];
  example?: boolean;
}

export interface RideSnapshot {
  rides: Ride[];
  administrator: string;
  account: string | null;
  isDriver: boolean;
  balanceWei: string;
  blockNumber: number;
  blockTimestamp: number;
  windows: Windows;
}

export interface NewRide {
  origin: number;
  destination: number;
  fareWei: string;
}

export interface EthereumProvider {
  request(args: { method: string; params?: unknown[] }): Promise<unknown>;
  on?(event: string, listener: (...args: unknown[]) => void): void;
  removeListener?(event: string, listener: (...args: unknown[]) => void): void;
}

declare global {
  interface Window { ethereum?: EthereumProvider }
}
