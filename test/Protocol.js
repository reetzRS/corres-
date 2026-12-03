const assert = require("node:assert/strict");
const { ethers, artifacts } = require("hardhat");
const protocol = require("../shared/protocol.json");

describe("Frontend protocol", function () {
  it("publishes the exact compiled ABIs, including the factory entrypoint and ride event", async function () {
    for (const name of ["RideFactory", "Ride"]) {
      assert.deepEqual(require(`../shared/abi/${name}.json`), (await artifacts.readArtifact(name)).abi,
        "Regenerate the frontend ABIs with npm run export:contracts.");
    }
    const abi = new ethers.utils.Interface(require("../shared/abi/Ride.json"));
    assert.equal(abi.getEvent("RideExpired").inputs[0].indexed, true);
  });

  it("requires the direct-start protocol before publishing and rejects the previous deployment", async function () {
    const { validatePublicDeployment } = require("../scripts/check-public-deployment");
    const previous = require("../deployments/history/sepolia-0x6FF733144184E03E32E9D80B5A51Fe114Cfd6c0d.json");
    assert.throws(() => validatePublicDeployment(previous, {}), /old boarding flow/);
    assert.throws(() => validatePublicDeployment({ ...previous, protocolSchemaVersion: protocol.schemaVersion }, {}), /no-argument Ride.start/);
    const updated = { ...previous, protocolSchemaVersion: protocol.schemaVersion, rideAbi: (await artifacts.readArtifact("Ride")).abi };
    assert.equal(validatePublicDeployment(updated, {}).protocolSchemaVersion, 2);
    assert.throws(() => validatePublicDeployment(updated, { VITE_NETWORK: "localhost" }), /sepolia/);
    const abi = new ethers.utils.Interface(updated.rideAbi);
    assert.equal(abi.getFunction("start()").inputs.length, 0);
  });
});
