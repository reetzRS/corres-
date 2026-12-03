import { describe, expect, it } from 'vitest';
import { parseFare, permissions, compareFares } from './rides';
import { exampleSnapshot } from '../config/examples';
import type { Ride } from './types';

const passenger = '0x0000000000000000000000000000000000000001';
const driver = '0x0000000000000000000000000000000000000002';
const outsider = '0x0000000000000000000000000000000000000003';
const ride = (override: Partial<Ride> = {}): Ride => ({ ...exampleSnapshot().rides[0], example: false, passenger, driver: null, deadline: 1000, ...override });

describe('Money at the UI boundary', () => {
  it('preserves every wei and accepts Brazilian decimal input', () => {
    expect(parseFare('0,000000000000000001')).toBe('1');
    expect(parseFare('1.000000000000000001')).toBe('1000000000000000001');
    expect(parseFare(' 0.004 ')).toBe('4000000000000000');
  });
  it.each(['0', '-1', '1e-3', 'abc', '0.0000000000000000001', '1,2.3'])('rejects an invalid fare: %s', (value) => {
    expect(() => parseFare(value)).toThrow();
  });
  it('sorts amounts beyond floating-point precision without collapsing them', () => {
    expect(compareFares(ride({ fareWei: '1000000000000000001' }), ride({ fareWei: '1000000000000000000' }))).toBe(-1);
  });
});

describe('Permissions from chain state', () => {
  it('requires an enabled driver and forbids self acceptance', () => {
    expect(permissions(ride(), driver, true, 999).accept).toBe(true);
    expect(permissions(ride(), passenger, true, 999).accept).toBe(false);
    expect(permissions(ride(), driver, false, 999).accept).toBe(false);
  });
  it('makes expiration permissionless at the exact deadline and blocks the previous action', () => {
    expect(permissions(ride(), outsider, false, 999).expire).toBe(false);
    expect(permissions(ride(), outsider, false, 1000).expire).toBe(true);
    expect(permissions(ride(), driver, true, 1000).accept).toBe(false);
    expect(permissions(ride(), passenger, false, 1000).cancel).toBe(false);
  });
  it('keeps accepted rides usable after driver revocation and separates participant roles', () => {
    const accepted = ride({ state: 'Accepted', driver });
    expect(permissions(accepted, driver, false, 999).start).toBe(true);
    expect(permissions(accepted, driver, false, 999).cancel).toBe(true);
    expect(permissions(accepted, passenger, false, 999).start).toBe(false);
    expect(permissions(accepted, passenger, false, 999).cancel).toBe(false);
    expect(permissions(ride({ state: 'InProgress', driver }), passenger, false, 999).complete).toBe(true);
  });
  it('allows only the beneficiary to withdraw and never offers expiration after settlement', () => {
    const completed = ride({ state: 'Completed', driver, beneficiary: driver, creditWei: '1' });
    expect(permissions(completed, driver, false, 2000).withdraw).toBe(true);
    expect(permissions(completed, passenger, false, 2000).withdraw).toBe(false);
    expect(permissions(completed, outsider, false, 2000).expire).toBe(false);
    expect(permissions({ ...completed, creditWei: '0' }, driver, false, 2000).withdraw).toBe(false);
  });
  it('never enables a transaction for examples or a disconnected wallet', () => {
    expect(Object.values(permissions({ ...ride(), example: true }, driver, true, 999))).not.toContain(true);
    expect(Object.values(permissions(ride(), null, true, 1000))).not.toContain(true);
  });
});
