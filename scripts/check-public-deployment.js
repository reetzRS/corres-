// Release gate: do not publish the visual preview as the Sepolia application.
const fs = require('node:fs');
const path = require('node:path');
const { utils, constants } = require('ethers');
const protocol = require('../shared/protocol.json');

function validatePublicDeployment(manifest, env = process.env) {
  if (env.VITE_NETWORK && env.VITE_NETWORK !== 'sepolia') {
    throw new Error('Public release requires VITE_NETWORK=sepolia.');
  }
  if (env.CORRES_DEPLOYMENTS_DIR) {
    throw new Error('Public release must use the versioned deployments directory.');
  }
  if (manifest.schemaVersion !== 1 || manifest.network !== 'sepolia' || manifest.chainId !== 11155111 ||
      !utils.isAddress(manifest.factoryAddress) || manifest.factoryAddress === constants.AddressZero ||
      !Number.isSafeInteger(manifest.deploymentBlock) || manifest.deploymentBlock < 0 ||
      !Array.isArray(manifest.factoryAbi) || !Array.isArray(manifest.rideAbi) ||
      !['runtimeCodeHash', 'deploymentBlockHash', 'deploymentTransactionHash'].every(key => utils.isHexString(manifest[key], 32))) {
    throw new Error('Invalid Sepolia deployment manifest.');
  }
  if (manifest.protocolSchemaVersion !== protocol.schemaVersion) {
    throw new Error('The selected factory uses the old boarding flow. Deploy protocol v2 and update the Sepolia manifest before publishing.');
  }
  try { new utils.Interface(manifest.rideAbi).getFunction('start()'); }
  catch { throw new Error('Protocol v2 requires the no-argument Ride.start() ABI.'); }
  return manifest;
}

module.exports = { validatePublicDeployment };

if (require.main === module) {
  try {
    const manifest = validatePublicDeployment(JSON.parse(fs.readFileSync(path.join(__dirname, '../deployments/sepolia.json'), 'utf8')));
    console.log('Sepolia release manifest:', manifest.factoryAddress);
  } catch (error) {
    console.error('Public build blocked. Deploy to Sepolia and version deployments/sepolia.json first.');
    console.error(error.code === 'ENOENT' ? 'Sepolia manifest is missing.' : error.message);
    process.exitCode = 1;
  }
}
