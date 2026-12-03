import { constants, utils } from 'ethers';

export function normalizeDriverAddress(value: string): string {
  const address = value.trim();
  if (!utils.isAddress(address) || address === constants.AddressZero) {
    throw new Error('Informe um endereço Ethereum válido e diferente do endereço zero.');
  }
  return utils.getAddress(address);
}
