const hre = require("hardhat");
const { setDriver } = require("./lib/deployment");
const { reportError } = require("./lib/settings");

async function main() {
  if (!["localhost", "sepolia"].includes(hre.network.name)) {
    throw new Error("Select --network localhost or --network sepolia.");
  }
  await setDriver(hre);
}

main().catch(reportError);
