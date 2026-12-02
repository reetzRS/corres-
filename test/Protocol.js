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

  it("uses the shared EIP-712 schema and rejects signatures bound to another chain, driver or deadline", async function () {
    const [, passenger, driver, other] = await ethers.getSigners();
    const factory = await (await ethers.getContractFactory("RideFactory")).deploy(300, 300, 900);
    await (await factory.setDriver(driver.address, true)).wait();
    const receipt = await (await factory.connect(passenger).createRide(1, 2, 1, { value: 1 })).wait();
    const ride = await ethers.getContractAt("Ride", receipt.events.find((event) => event.event === "RideCreated").args.ride);
    await (await ride.connect(driver).accept()).wait();
    const schema = protocol.boardingAuthorization;
    const domain = { ...schema.domain, chainId: (await ethers.provider.getNetwork()).chainId, verifyingContract: ride.address };
    const value = { driver: driver.address, deadline: await ride.deadline() };
    const encodedType = ethers.utils._TypedDataEncoder.from(schema.types).encodeType(schema.primaryType);
    assert.equal(await ride.START_TYPEHASH(), ethers.utils.id(encodedType));
    for (const [changedDomain, changedValue] of [
      [{ ...domain, chainId: 1 }, value],
      [domain, { ...value, driver: other.address }],
      [domain, { ...value, deadline: value.deadline.add(1) }],
    ]) {
      const signature = await passenger._signTypedData(changedDomain, schema.types, changedValue);
      await assert.rejects(ride.connect(driver).start(signature), /Invalid boarding authorization/);
      assert.equal(await ride.state(), protocol.states.Accepted);
    }
    const valid = await passenger._signTypedData(domain, schema.types, value);
    await (await ride.connect(driver).start(valid)).wait();
    assert.equal(await ride.state(), protocol.states.InProgress);
  });
});
