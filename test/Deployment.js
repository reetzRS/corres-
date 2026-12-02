const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const hre = require("hardhat");
const { deploy, setDriver } = require("../scripts/lib/deployment");
const { settings, assertNetwork, privateKey } = require("../scripts/lib/settings");
const protocol = require("../shared/protocol.json");

describe("Deployment and driver administration", function () {
  let directory, options, snapshot, admin, defaultDriver, other;

  beforeEach(async function () {
    snapshot = await hre.network.provider.send("evm_snapshot");
    [admin, defaultDriver, other] = await hre.ethers.getSigners();
    directory = fs.mkdtempSync(path.join(os.tmpdir(), "corridas-deployment-"));
    options = { env: {}, directory, abiDirectory: path.join(directory, "abi"), log: () => {} };
  });

  afterEach(async function () {
    await hre.network.provider.send("evm_revert", [snapshot]);
    fs.rmSync(directory, { recursive: true, force: true });
  });

  function driverOptions(enabled = "true") {
    return { ...options, env: { DRIVER_ADDRESS: other.address, DRIVER_ENABLED: enabled } };
  }

  it("exports a usable manifest and ABIs, records provenance and enables the local demo driver", async function () {
    const manifest = await deploy(hre, options);
    const factory = await hre.ethers.getContractAt("RideFactory", manifest.factoryAddress);
    assert.equal(manifest.chainId, protocol.networks.localhost.chainId);
    assert.equal(manifest.network, "localhost");
    assert.equal(manifest.administrator, admin.address);
    assert.deepEqual(manifest.windows, protocol.defaultWindows);
    assert.deepEqual(manifest.constructorArguments, [300, 300, 900]);
    assert.equal(await factory.isDriver(defaultDriver.address), true);
    assert.equal(await factory.ZONE_COUNT(), protocol.zones.length);
    assert.equal(manifest.runtimeCodeHash, hre.ethers.utils.keccak256(await hre.ethers.provider.getCode(factory.address)));
    assert.match(manifest.compiler.version, /^0\.8\.17\+/);
    assert.equal(manifest.compiler.settings.optimizer.enabled, true);
    assert.match(manifest.gitRevision, /^[0-9a-f]{40}$/);
    assert.equal(typeof manifest.sourceDirty, "boolean");
    assert.equal(manifest.explorerUrl, null);
    assert.equal(JSON.stringify(manifest).includes("PRIVATE_KEY"), false);
    assert.equal(JSON.stringify(manifest).includes("RPC_URL"), false);
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(directory, "localhost.json"))), manifest);
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(directory, "history", `localhost-${factory.address}.json`))), manifest);
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(options.abiDirectory, "RideFactory.json"))), manifest.factoryAbi);
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(options.abiDirectory, "Ride.json"))), manifest.rideAbi);
    assert.ok(new hre.ethers.utils.Interface(manifest.factoryAbi).getFunction("expireRide(address)"));
  });

  it("supports explicit durations and drivers and preserves previous deployment manifests", async function () {
    const first = await deploy(hre, options);
    const second = await deploy(hre, { ...options, env: {
      ACCEPT_WINDOW_SECONDS: "60", START_WINDOW_SECONDS: "120", COMPLETION_WINDOW_SECONDS: "180",
      DRIVER_ADDRESSES: `${other.address},${other.address}`,
    } });
    const factory = await hre.ethers.getContractAt("RideFactory", second.factoryAddress);
    assert.notEqual(first.factoryAddress, second.factoryAddress);
    assert.deepEqual(second.constructorArguments, [60, 120, 180]);
    assert.equal(await factory.acceptWindow(), 60);
    assert.equal(await factory.isDriver(other.address), true);
    assert.equal(await factory.isDriver(defaultDriver.address), false);
    assert.equal(fs.readdirSync(path.join(directory, "history")).length, 2);
    assert.equal(JSON.parse(fs.readFileSync(path.join(directory, "localhost.json"))).factoryAddress, second.factoryAddress);
  });

  it("rejects malformed settings and missing public credentials before deployment", async function () {
    for (const value of ["0", "-1", "1.5", "4294967296", "", "seconds"]) {
      assert.throws(() => settings("localhost", { ACCEPT_WINDOW_SECONDS: value }), /positive uint32/);
    }
    for (const value of ["not-an-address", hre.ethers.constants.AddressZero]) {
      assert.throws(() => settings("localhost", { DRIVER_ADDRESSES: value }), /nonzero Ethereum address/);
    }
    assert.throws(() => settings("mainnet", {}), /Only localhost and sepolia/);
    assert.throws(() => settings("sepolia", {}), /SEPOLIA_RPC_URL and SEPOLIA_PRIVATE_KEY/);
    assert.throws(() => privateKey({ SEPOLIA_PRIVATE_KEY: "invalid" }), /32-byte private key/);
    const env = { SEPOLIA_RPC_URL: "https://example.invalid", SEPOLIA_PRIVATE_KEY: hre.ethers.Wallet.createRandom().privateKey };
    assert.throws(() => settings("sepolia", { ...env, SEPOLIA_RPC_URL: "http://example.invalid" }), /HTTPS/);
    await assert.rejects(assertNetwork(hre.ethers.provider, settings("sepolia", env)), /11155111/);
    await assert.rejects(deploy(hre, { ...options, env: { DRIVER_ADDRESSES: "invalid" } }), /nonzero Ethereum address/);
    assert.equal(fs.existsSync(path.join(directory, "localhost.json")), false);
  });

  it("fails before deployment when the signer cannot fund the estimated gas", async function () {
    await hre.network.provider.send("hardhat_setBalance", [admin.address, "0x0"]);
    await assert.rejects(deploy(hre, options), /Insufficient ETH|funds/i);
    assert.equal(fs.existsSync(path.join(directory, "localhost.json")), false);
  });

  it("enables and revokes a driver, skipping a repeated configuration without spending gas", async function () {
    const manifest = await deploy(hre, options);
    const factory = await hre.ethers.getContractAt("RideFactory", manifest.factoryAddress);
    assert.equal((await setDriver(hre, driverOptions())).changed, true);
    assert.equal(await factory.isDriver(other.address), true);
    const nonce = await admin.getTransactionCount();
    assert.equal((await setDriver(hre, driverOptions())).changed, false);
    assert.equal(await admin.getTransactionCount(), nonce);
    assert.equal((await setDriver(hre, driverOptions("false"))).changed, true);
    assert.equal(await factory.isDriver(other.address), false);
  });

  it("rejects missing manifests, invalid flags and a signer other than the administrator", async function () {
    await assert.rejects(setDriver(hre, driverOptions()), /manifest not found/);
    await deploy(hre, options);
    await assert.rejects(setDriver(hre, driverOptions("yes")), /true or false/);
    const wrongSigner = { ...hre, ethers: { ...hre.ethers, getSigners: async () => [other] } };
    await assert.rejects(setDriver(wrongSigner, driverOptions()), /not the factory administrator/);
  });

  it("rejects mismatched manifests and missing bytecode before administrative transactions", async function () {
    const manifest = await deploy(hre, options);
    const filename = path.join(directory, "localhost.json");
    const nonce = await admin.getTransactionCount();
    for (const change of [
      { chainId: 1 }, { network: "sepolia" }, { schemaVersion: 2 },
      { factoryAddress: hre.ethers.constants.AddressZero },
      { runtimeCodeHash: hre.ethers.constants.HashZero },
      { deploymentBlockHash: hre.ethers.constants.HashZero },
    ]) {
      fs.writeFileSync(filename, JSON.stringify({ ...manifest, ...change }));
      await assert.rejects(setDriver(hre, driverOptions()), /manifest/);
    }
    fs.writeFileSync(filename, JSON.stringify(manifest));
    await hre.network.provider.send("hardhat_setCode", [manifest.factoryAddress, "0x"]);
    await assert.rejects(setDriver(hre, driverOptions()), /bytecode/);
    assert.equal(await admin.getTransactionCount(), nonce);
  });
});
