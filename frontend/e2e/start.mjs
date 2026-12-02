// Dedicated test chain and manifests. Never touches an existing developer node or deployment.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const require = createRequire(path.join(root, 'package.json'));
const { ethers } = require('ethers');
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'corres-browser-'));
const endpoint = 'http://127.0.0.1:18545';
const children = [];
const cleanup = () => { for (const child of children) child.kill('SIGTERM'); fs.rmSync(temporary, { recursive: true, force: true }); };
process.on('SIGTERM', () => { cleanup(); process.exit(0); });
process.on('SIGINT', () => { cleanup(); process.exit(0); });

try {
  // Fail instead of accidentally connecting the tests to someone else's node.
  try { await fetch(endpoint); throw new Error('Port 18545 is already occupied. Stop the existing listener before running browser tests.'); }
  catch (error) { if (error.message.includes('already occupied')) throw error; }
  const node = spawn(process.execPath, [require.resolve('hardhat/internal/cli/bootstrap.js'), 'node', '--hostname', '127.0.0.1', '--port', '18545'], {
    cwd: root, env: { ...process.env, HARDHAT_NETWORK: 'hardhat' }, stdio: 'ignore',
  });
  children.push(node);
  const provider = new ethers.providers.JsonRpcProvider(endpoint);
  let ready = false;
  for (let attempt = 0; attempt < 100; attempt++) {
    try { await provider.getBlockNumber(); ready = true; break; } catch { /* Node startup. */ }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  if (!ready) throw new Error('The isolated Hardhat node failed to start.');
  process.env.HARDHAT_NETWORK = 'localhost';
  process.env.LOCAL_RPC_URL = endpoint;
  const hre = require('hardhat');
  await hre.run('compile');
  await require('./scripts/lib/deployment.js').deploy(hre, { directory: temporary, abiDirectory: path.join(temporary, 'abi'), env: {}, log() {} });
  const viteBin = path.join(path.dirname(require.resolve('vite/package.json')), 'bin/vite.js');
  const vite = spawn(process.execPath, [viteBin, '--host', '127.0.0.1', '--port', '4173', '--strictPort'], {
    cwd: path.join(root, 'frontend'),
    env: { ...process.env, VITE_NETWORK: 'localhost', VITE_PUBLIC_RPC_URL: endpoint, CORRES_DEPLOYMENTS_DIR: temporary },
    stdio: ['ignore', 'inherit', 'inherit'],
  });
  children.push(vite);
  await new Promise((resolve, reject) => { vite.once('exit', (code) => code ? reject(new Error(`Vite exited with ${code}.`)) : resolve()); vite.once('error', reject); });
} finally { cleanup(); }
