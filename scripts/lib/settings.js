const { utils, constants } = require("ethers");
const protocol = require("../../shared/protocol.json");

function privateKey(env) {
  const value = env.SEPOLIA_PRIVATE_KEY;
  if (value && !/^0x[0-9a-fA-F]{64}$/.test(value)) {
    throw new Error("SEPOLIA_PRIVATE_KEY must be a 0x-prefixed, 32-byte private key.");
  }
  return value;
}

function driverAddress(value) {
  if (!utils.isAddress(value) || value === constants.AddressZero) {
    throw new Error("Driver address must be a nonzero Ethereum address.");
  }
  return utils.getAddress(value);
}

function settings(networkName, env = process.env) {
  const name = networkName === "hardhat" ? "localhost" : networkName;
  const profile = protocol.networks[name];
  if (!profile) throw new Error("Only localhost and sepolia are supported.");
  if (name === "sepolia") {
    if (!env.SEPOLIA_RPC_URL || !privateKey(env)) {
      throw new Error("Set SEPOLIA_RPC_URL and SEPOLIA_PRIVATE_KEY in .env before using Sepolia.");
    }
    let url;
    try { url = new URL(env.SEPOLIA_RPC_URL); } catch { /* Report only the variable name. */ }
    if (!url || url.protocol !== "https:") throw new Error("SEPOLIA_RPC_URL must use HTTPS.");
  }

  const windows = {};
  for (const [key, variable] of Object.entries({
    acceptWindow: "ACCEPT_WINDOW_SECONDS",
    startWindow: "START_WINDOW_SECONDS",
    completionWindow: "COMPLETION_WINDOW_SECONDS",
  })) {
    const raw = env[variable] ?? String(protocol.defaultWindows[key]);
    const value = Number(raw);
    if (!/^\d+$/.test(raw) || !Number.isInteger(value) || value < 1 || value > 0xffffffff) {
      throw new Error(`${variable} must be a positive uint32 integer in seconds.`);
    }
    windows[key] = value;
  }
  const drivers = [...new Set((env.DRIVER_ADDRESSES || "").split(",")
    .map((value) => value.trim()).filter(Boolean).map(driverAddress))];
  return { name, ...profile, windows, drivers, confirmations: name === "sepolia" ? 2 : 1 };
}

async function assertNetwork(provider, configuration) {
  if ((await provider.getNetwork()).chainId !== configuration.chainId) {
    throw new Error(`RPC chain ID must be ${configuration.chainId} for ${configuration.name}.`);
  }
}

function reportError(error) {
  let message = error.reason || error.message || "Unknown error";
  for (const value of [process.env.SEPOLIA_PRIVATE_KEY, process.env.SEPOLIA_RPC_URL]) {
    if (value) message = message.split(value).join("[redacted]");
  }
  console.error(message);
  process.exitCode = 1;
}

module.exports = { settings, privateKey, driverAddress, assertNetwork, reportError };
