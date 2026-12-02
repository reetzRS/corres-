import { utils } from 'ethers';
import protocol from '../../../shared/protocol.json';
import type { Deployment, NetworkName } from '../domain/types';

export const network: NetworkName = __CORRES_NETWORK__;
export const chainId = protocol.networks[network].chainId;
export const rpcUrl = import.meta.env.VITE_PUBLIC_RPC_URL || (network === 'localhost'
  ? 'http://127.0.0.1:8545' : 'https://ethereum-sepolia-rpc.publicnode.com');
export const networkLabel = network === 'localhost' ? 'Hardhat local' : 'Sepolia';
export const explorerUrl = protocol.networks[network].explorerUrl;

export function parseDeployment(value: unknown): Deployment | null {
  if (value === null) return null;
  if (!value || typeof value !== 'object') throw new Error('Configuração pública de implantação inválida.');
  const data = value as Record<string, unknown>;
  if (data.schemaVersion !== 1 || data.network !== network || data.chainId !== chainId ||
      typeof data.factoryAddress !== 'string' || !utils.isAddress(data.factoryAddress) ||
      typeof data.deploymentBlock !== 'number' || !Number.isSafeInteger(data.deploymentBlock) || data.deploymentBlock < 0 ||
      !Array.isArray(data.factoryAbi) || !Array.isArray(data.rideAbi) ||
      !['runtimeCodeHash', 'deploymentBlockHash', 'deploymentTransactionHash'].every((key) => typeof data[key] === 'string' && utils.isHexString(data[key], 32))) {
    throw new Error('O manifest não corresponde à rede ou à versão esperada. Gere novamente o deploy e o build.');
  }
  return data as unknown as Deployment;
}

export async function loadDeployment(): Promise<Deployment | null> {
  const response = await fetch(`${import.meta.env.BASE_URL}deployment.json`, { cache: 'no-store' });
  if (!response.ok) throw new Error('Não foi possível carregar a configuração de implantação.');
  return parseDeployment(await response.json());
}

export const explorerLink = (type: 'address' | 'tx', value: string) => explorerUrl ? `${explorerUrl}/${type}/${value}` : null;
