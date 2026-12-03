import { utils } from 'ethers';
import protocol from '../../../shared/protocol.json';
import type { Ride, RideSnapshot, RideState } from '../domain/types';

/** Read-only visual fixtures. Never used by the blockchain gateway or wallet service. */
export function exampleSnapshot(): RideSnapshot {
  const timestamp = Math.floor(Date.now() / 1000);
  const states: RideState[] = ['Open', 'Open', 'Open', 'Accepted', 'InProgress', 'Completed', 'Cancelled'];
  const rides = states.map((state, index): Ride => ({
    id: 1042 - index,
    address: utils.getAddress(`0x${(1042 - index).toString(16).padStart(40, '0')}`),
    origin: [1, 2, 3, 4, 1, 2, 3][index],
    destination: [4, 1, 2, 2, 3, 4, 1][index],
    state,
    passenger: '0x0000000000000000000000000000000000000001',
    driver: index > 2 ? '0x0000000000000000000000000000000000000002' : null,
    beneficiary: index > 4 ? `0x${(index === 5 ? '2' : '1').padStart(40, '0')}` : null,
    fareWei: utils.parseEther(['0.004', '0.003', '0.005', '0.0045', '0.0035', '0.006', '0.003'][index]).toString(),
    creditWei: index > 4 ? utils.parseEther(index === 5 ? '0.006' : '0.003').toString() : '0',
    deadline: timestamp + (index === 4 ? 870 : 292 - index * 35),
    history: [],
    example: true,
  }));
  return { rides, administrator: '0x0000000000000000000000000000000000000000', account: null, balanceWei: '0', isDriver: false, blockNumber: 0, blockTimestamp: timestamp, windows: protocol.defaultWindows };
}
