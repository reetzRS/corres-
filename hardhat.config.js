require("@nomiclabs/hardhat-ethers");

const fs = require("node:fs");
const path = require("node:path");
const envFile = path.join(__dirname, ".env");
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);
const { privateKey } = require("./scripts/lib/settings");
const { networks } = require("./shared/protocol.json");
const sepoliaKey = privateKey(process.env);

const { subtask } = require("hardhat/config");
const { TASK_COMPILE_SOLIDITY_GET_SOLC_BUILD } = require("hardhat/builtin-tasks/task-names");
const solc = require("solc");

const solidityVersion = "0.8.17";

subtask(TASK_COMPILE_SOLIDITY_GET_SOLC_BUILD).setAction(({ solcVersion }, _, runSuper) => {
  if (solcVersion !== solidityVersion) return runSuper();

  return {
    compilerPath: require.resolve("solc/soljson.js"),
    isSolcJs: true,
    version: solcVersion,
    longVersion: solc.version(),
  };
});

module.exports = {
  solidity: { version: solidityVersion, settings: { optimizer: { enabled: true, runs: 200 } } },
  networks: {
    localhost: {
      url: process.env.LOCAL_RPC_URL || "http://127.0.0.1:8545",
      chainId: networks.localhost.chainId,
    },
    sepolia: {
      // The mutation scripts require an explicit SEPOLIA_RPC_URL before any RPC call.
      url: process.env.SEPOLIA_RPC_URL || "https://rpc.sepolia.org",
      chainId: networks.sepolia.chainId,
      accounts: sepoliaKey ? [sepoliaKey] : [],
    },
  },
};
