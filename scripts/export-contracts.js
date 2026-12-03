const fs = require("node:fs");
const path = require("node:path");
const { artifacts } = require("hardhat");
const { exportAbis } = require("./lib/deployment");
const { reportError } = require("./lib/settings");

async function main() {
  await exportAbis(artifacts);
  const build = await artifacts.getBuildInfo("contracts/RideFactory.sol:RideFactory");
  const filename = path.join(__dirname, "../deployments/verification/sepolia-standard-input.json");
  fs.mkdirSync(path.dirname(filename), { recursive: true });
  fs.writeFileSync(filename, JSON.stringify(build.input, null, 2) + "\n");
  console.log("ABIs exported to shared/abi; current compiler input exported for verification.");
}

main().catch(reportError);
