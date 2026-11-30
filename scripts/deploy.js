const fs = require("node:fs");
const path = require("node:path");
const { artifacts, ethers, network } = require("hardhat");

async function main() {
  if (network.name !== "localhost") {
    throw new Error("Use --network localhost to deploy to the running demo node.");
  }

  const [, driver] = await ethers.getSigners();
  const factory = await (await ethers.getContractFactory("RideFactory")).deploy(300, 300, 900);
  const receipt = await factory.deployTransaction.wait();
  await (await factory.setDriver(driver.address, true)).wait();

  const deployment = {
    chainId: (await ethers.provider.getNetwork()).chainId,
    factoryAddress: factory.address,
    deploymentBlock: receipt.blockNumber,
    factoryAbi: (await artifacts.readArtifact("RideFactory")).abi,
    rideAbi: (await artifacts.readArtifact("Ride")).abi,
  };
  const output = path.join(__dirname, "..", "deployment.localhost.json");
  fs.writeFileSync(output, JSON.stringify(deployment, null, 2) + "\n");
  console.log("Factory deployed at", factory.address);
  console.log("Demo driver:", driver.address);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
