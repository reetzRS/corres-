import { BigNumber, utils } from 'ethers';
import protocol from '../../../shared/protocol.json';
import type { Ride, RideState } from './types';

export const stateLabels: Record<RideState, string> = {
  Open: 'Aberta', Accepted: 'Aceita', InProgress: 'Em andamento',
  Completed: 'Concluída', Cancelled: 'Cancelada', Expired: 'Expirada',
};

export const isTerminal = (state: RideState) => ['Completed', 'Cancelled', 'Expired'].includes(state);
export const sameAddress = (a?: string | null, b?: string | null) => Boolean(a && b && a.toLowerCase() === b.toLowerCase());
export const shortAddress = (value: string) => `${value.slice(0, 6)}…${value.slice(-4)}`;
export const zoneLabel = (id: number) => protocol.zones.find((zone) => zone.id === id)?.label ?? `Zona ${id}`;
export const formatEth = (wei: string) => utils.formatEther(wei).replace('.', ',');
export const ownsRide = (ride: Ride, account: string | null) => sameAddress(ride.passenger, account) || sameAddress(ride.driver, account);
export const hasCredit = (ride: Pick<Ride, 'creditWei'>) => BigNumber.from(ride.creditWei).gt(0);

export function parseFare(value: string): string {
  const normalized = value.trim().replace(',', '.');
  if (!/^\d+(\.\d{1,18})?$/.test(normalized)) throw new Error('Informe uma tarifa com até 18 casas decimais.');
  const wei = utils.parseEther(normalized);
  if (wei.lte(0)) throw new Error('A tarifa deve ser maior que zero.');
  return wei.toString();
}

export function decodeState(value: number): RideState {
  const state = Object.entries(protocol.states).find(([, index]) => index === value)?.[0];
  if (!state) throw new Error('Estado de corrida não reconhecido. Confira a versão dos contratos.');
  return state as RideState;
}

/** Permissions use the last block timestamp, never the browser's local clock. */
export function permissions(ride: Ride, account: string | null, enabledDriver: boolean, timestamp: number) {
  const connected = Boolean(account) && !ride.example;
  const active = !isTerminal(ride.state);
  const withinDeadline = timestamp < ride.deadline;
  const passenger = sameAddress(ride.passenger, account);
  const driver = sameAddress(ride.driver, account);
  return {
    accept: connected && ride.state === 'Open' && withinDeadline && enabledDriver && !passenger,
    start: connected && ride.state === 'Accepted' && withinDeadline && driver,
    sign: connected && ride.state === 'Accepted' && withinDeadline && passenger,
    complete: connected && ride.state === 'InProgress' && withinDeadline && passenger,
    cancel: connected && withinDeadline && ((ride.state === 'Open' && passenger) || (ride.state === 'Accepted' && driver)),
    expire: connected && active && !withinDeadline,
    withdraw: connected && isTerminal(ride.state) && sameAddress(ride.beneficiary, account) && BigNumber.from(ride.creditWei).gt(0),
  };
}

export function compareFares(left: Ride, right: Ride) {
  const a = BigNumber.from(left.fareWei);
  const b = BigNumber.from(right.fareWei);
  return a.eq(b) ? 0 : a.gt(b) ? -1 : 1;
}

export function remainingTime(deadline: number, timestamp: number): string {
  const seconds = Math.max(0, deadline - timestamp);
  if (!seconds) return 'Prazo vencido';
  return `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`;
}
