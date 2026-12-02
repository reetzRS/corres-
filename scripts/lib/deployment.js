const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { settings, assertNetwork, driverAddress } = require("./settings");
const protocol = require("../../shared/protocol.json");

const root = path.join(__dirname, "../..");

function writeJson(filename, value) {
  fs.mkdirSync(path.dirname(filename), { recursive: true });
  const temporary = `${filename}.tmp`;
  fs.writeFileSync(temporary, JSON.stringify(value, null, 2) + "\n");
  fs.renameSync(temporary, filename);
}

function sourceVersion() {
  try {
    const options = { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] };
    return {
      gitRevision: execFileSync("git", ["rev-parse", "HEAD"], options).trim(),
      sourceDirty: Boolean(execFileSync("git", ["status", "--porcelain", "--", "contracts", "scripts", "shared", "hardhat.config.js", "package.json", "package-lock.json"], options).trim()),
    };
  } catch {
    return { gitRevision: null, sourceDirty: null };
  }
}

async function exportAbis(artifacts, directory = path.join(root, "shared/abi")) {
  const factory = await artifacts.readArtifact("RideFactory");
  const ride = await artifacts.readArtifact("Ride");
  writeJson(path.join(directory, "RideFactory.json"), factory.abi);
  writeJson(path.join(directory, "Ride.json"), ride.abi);
  return { factoryAbi: factory.abi, rideAbi: ride.abi };
}

async function deploy(hre, {
  env = process.env,
  directory = path.join(root, "deployments"),
  abiDirectory = path.join(root, "shared/abi"),
  log = console.log,
} = {}) {
  const configuration = settings(hre.network.name, env);
  const { ethers, artifacts } = hre;
  await assertNetwork(ethers.provider, configuration);
  const [deployer, localDriver] = await ethers.getSigners();
  if (!deployer) throw new Error("No deployment signer configured.");
  const drivers = configuration.drivers.length ? configuration.drivers :
    configuration.name === "localhost" && localDriver ? [localDriver.address] : [];
  const contract = await ethers.getContractFactory("RideFactory", deployer);
  const args = [configuration.windows.acceptWindow, configuration.windows.startWindow, configuration.windows.completionWindow];
  const gas = await deployer.estimateGas(contract.getDeployTransaction(...args));
  const fees = await ethers.provider.getFeeData();
  const estimatedCost = gas.add(100000 * drivers.length)
    .mul(fees.maxFeePerGas || fees.gasPrice).mul(120).div(100);
  if ((await deployer.getBalance()).lt(estimatedCost)) {
    throw new Error("Insufficient ETH for estimated deployment and driver registration gas (including a 20% margin).");
  }

  const abis = await exportAbis(artifacts, abiDirectory);
  const factory = await contract.deploy(...args);
  const receipt = await factory.deployTransaction.wait(configuration.confirmations);
  const code = await ethers.provider.getCode(factory.address);
  if (code === "0x") throw new Error("Factory bytecode is absent after deployment.");
  const build = await artifacts.getBuildInfo("contracts/RideFactory.sol:RideFactory");
  const manifest = {
    schemaVersion: 1,
    protocolSchemaVersion: protocol.schemaVersion,
    network: configuration.name,
    chainId: configuration.chainId,
    factoryAddress: factory.address,
    administrator: deployer.address,
    deploymentBlock: receipt.blockNumber,
    deploymentBlockHash: receipt.blockHash,
    deploymentTransactionHash: receipt.transactionHash,
    runtimeCodeHash: ethers.utils.keccak256(code),
    constructorArguments: args,
    windows: configuration.windows,
    explorerUrl: configuration.explorerUrl,
    currency: protocol.currency,
    compiler: { version: build.solcLongVersion, settings: build.input.settings },
    ...sourceVersion(),
    ...abis,
  };
  // Preserve the address even if a subsequent driver-registration transaction fails.
  writeJson(path.join(directory, "history", `${configuration.name}-${factory.address}.json`), manifest);
  writeJson(path.join(directory, `${configuration.name}.json`), manifest);
  log("Factory:", factory.address);
  log("Manifest:", path.join(directory, `${configuration.name}.json`));
  for (const address of drivers) {
    await (await factory.setDriver(address, true)).wait(configuration.confirmations);
    log("Driver enabled:", address);
  }
  return manifest;
}

async function loadDeployment(hre, configuration, directory) {
  await assertNetwork(hre.ethers.provider, configuration);
  const filename = path.join(directory, `${configuration.name}.json`);
  if (!fs.existsSync(filename)) throw new Error(`Deployment manifest not found for ${configuration.name}.`);
  const manifest = JSON.parse(fs.readFileSync(filename, "utf8"));
  if (manifest.schemaVersion !== 1 || manifest.network !== configuration.name || manifest.chainId !== configuration.chainId) {
    throw new Error("Deployment manifest does not match the selected network or schema.");
  }
  if (!hre.ethers.utils.isAddress(manifest.factoryAddress)) throw new Error("Invalid factory address in manifest.");
  const code = await hre.ethers.provider.getCode(manifest.factoryAddress);
  if (code === "0x" || hre.ethers.utils.keccak256(code) !== manifest.runtimeCodeHash) {
    throw new Error("Factory bytecode does not match the deployment manifest; check the network or redeploy after a local reset.");
  }
  const receipt = await hre.ethers.provider.getTransactionReceipt(manifest.deploymentTransactionHash);
  if (!receipt || receipt.status !== 1 || receipt.blockHash !== manifest.deploymentBlockHash ||
      receipt.blockNumber !== manifest.deploymentBlock || receipt.contractAddress !== manifest.factoryAddress) {
    throw new Error("Factory deployment receipt does not match the manifest.");
  }
  return manifest;
}

async function setDriver(hre, {
  env = process.env,
  directory = path.join(root, "deployments"),
  log = console.log,
} = {}) {
  const configuration = settings(hre.network.name, env);
  const address = driverAddress(env.DRIVER_ADDRESS || "");
  if (!["true", "false"].includes(env.DRIVER_ENABLED)) {
    throw new Error("Set DRIVER_ENABLED to true or false.");
  }
  const enabled = env.DRIVER_ENABLED === "true";
  const manifest = await loadDeployment(hre, configuration, directory);
  const [administrator] = await hre.ethers.getSigners();
  if (!administrator) throw new Error("No administrator signer configured.");
  const factory = await hre.ethers.getContractAt(manifest.factoryAbi, manifest.factoryAddress, administrator);
  if (await factory.administrator() !== administrator.address) {
    throw new Error("Configured signer is not the factory administrator.");
  }
  if (await factory.isDriver(address) === enabled) {
    log("Driver status already configured:", address, enabled);
    return { changed: false };
  }
  const receipt = await (await factory.setDriver(address, enabled)).wait(configuration.confirmations);
  log("Driver status updated:", address, enabled, receipt.transactionHash);
  return { changed: true, transactionHash: receipt.transactionHash };
}

module.exports = { deploy, exportAbis, setDriver, loadDeployment };
