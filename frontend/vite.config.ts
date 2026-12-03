import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import protocol from '../shared/protocol.json';

const root = fileURLToPath(new URL('.', import.meta.url));

/** Serve/export only the selected public deployment; backend .env never enters Vite. */
function deploymentPlugin(network: 'localhost' | 'sepolia'): Plugin {
  const directory = process.env.CORRES_DEPLOYMENTS_DIR || path.resolve(root, '../deployments');
  const readManifest = () => {
    const filename = path.resolve(directory, `${network}.json`);
    if (!fs.existsSync(filename)) return 'null';
    const manifest = JSON.parse(fs.readFileSync(filename, 'utf8'));
    if (manifest.chainId !== protocol.networks[network].chainId || manifest.network !== network) {
      throw new Error(`O manifest de ${network} não corresponde à rede selecionada.`);
    }
    return JSON.stringify(manifest);
  };
  const readHistory = () => {
    const history = path.join(directory, 'history');
    const files = fs.existsSync(history) ? fs.readdirSync(history).filter((file) => file.startsWith(`${network}-`) && file.endsWith('.json')) : [];
    return JSON.stringify(files.map((file) => JSON.parse(fs.readFileSync(path.join(history, file), 'utf8')))
      .filter((manifest) => manifest.network === network && manifest.chainId === protocol.networks[network].chainId));
  };
  return {
    name: 'corres-public-deployment',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const pathname = request.url?.split('?')[0];
        if (pathname?.endsWith('/deployment.json') || pathname?.endsWith('/deployment-history.json')) {
          response.setHeader('Content-Type', 'application/json');
          response.setHeader('Cache-Control', 'no-store');
          response.end(pathname.endsWith('/deployment-history.json') ? readHistory() : readManifest());
        } else next();
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'deployment.json', source: readManifest() });
      this.emitFile({ type: 'asset', fileName: 'deployment-history.json', source: readHistory() });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, root, 'VITE_');
  const network = env.VITE_NETWORK || (mode === 'development' ? 'localhost' : 'sepolia');
  if (network !== 'localhost' && network !== 'sepolia') throw new Error('VITE_NETWORK deve ser localhost ou sepolia.');
  return {
    base: env.VITE_BASE_PATH || '/',
    plugins: [react(), deploymentPlugin(network)],
    define: { __CORRES_NETWORK__: JSON.stringify(network) },
    build: { rollupOptions: { output: { manualChunks: { ethereum: ['ethers'], react: ['react', 'react-dom'] } } } },
    server: { fs: { allow: [root, path.resolve(root, '../shared')] } },
    test: {
      environment: 'jsdom',
      setupFiles: ['src/test/setup.ts'],
      include: ['src/**/*.test.{ts,tsx}'],
      restoreMocks: true,
    },
  };
});
