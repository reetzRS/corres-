const hre = require("hardhat");
const { deploy } = require("./lib/deployment");
const { reportError } = require("./lib/settings");

async function main() {
  if (!["localhost", "sepolia"].includes(hre.network.name)) {
    throw new Error("Select --network localhost or --network sepolia; an ephemeral deploy is not published.");
  }
  await deploy(hre);
}

main().catch(reportError);
