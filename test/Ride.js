const assert = require("node:assert/strict");
const { ethers, network } = require("hardhat");

const fare = ethers.utils.parseEther("0.05");
const { states: State } = require("../shared/protocol.json");

describe("Ride lifecycle", function () {
  let admin, passenger, driver, otherDriver, outsider, factory;

  beforeEach(async function () {
    [admin, passenger, driver, otherDriver, outsider] = await ethers.getSigners();
    factory = await (await ethers.getContractFactory("RideFactory")).deploy(300, 300, 900);
    await factory.deployed();
    await (await factory.setDriver(driver.address, true)).wait();
    await (await factory.setDriver(otherDriver.address, true)).wait();
  });

  async function rideFrom(transaction) {
    const receipt = await transaction.wait();
    const [event] = await factory.queryFilter(factory.filters.RideCreated(), receipt.blockNumber);
    assert.ok(event);
    return ethers.getContractAt("Ride", event.args.ride);
  }

  async function createRide(destination = 2) {
    return rideFrom(await factory.connect(passenger).createRide(1, destination, fare, { value: fare }));
  }

  async function assertCredit(ride, recipient) {
    assert.equal(await ride.beneficiary(), recipient);
    assert.ok((await ride.credit()).eq(fare));
  }

  it("validates zones and deposits, allowing a trip within the same zone", async function () {
    await assert.rejects(factory.connect(passenger).createRide(0, 2, fare, { value: fare }), /Invalid origin/);
    await assert.rejects(factory.connect(passenger).createRide(1, 5, fare, { value: fare }), /Invalid destination/);
    await assert.rejects(factory.connect(passenger).createRide(1, 2, fare), /Invalid deposit/);
    await assert.rejects(factory.connect(passenger).createRide(1, 2, 0), /Invalid deposit/);
    const ride = await createRide(1);
    assert.equal(await ride.origin(), await ride.destination());
    assert.equal(await ride.passenger(), passenger.address);
    assert.ok((await ethers.provider.getBalance(ride.address)).eq(fare));
    assert.ok((await ethers.provider.getBalance(factory.address)).isZero());
  });

  it("enforces driver permissions and accepts only the first eligible driver", async function () {
    const ride = await createRide();
    await assert.rejects(factory.connect(outsider).setDriver(outsider.address, true), /Administrator only/);
    await assert.rejects(ride.connect(outsider).accept(), /Driver not enabled/);
    await (await factory.setDriver(passenger.address, true)).wait();
    await assert.rejects(ride.connect(passenger).accept(), /Passenger cannot accept/);
    await (await ride.connect(driver).accept()).wait();
    await assert.rejects(ride.connect(otherDriver).accept(), /Invalid state/);
    assert.equal(await ride.driver(), driver.address);
  });

  it("allows only the associated driver to start directly and preserves accepted rides on revocation", async function () {
    const ride = await createRide();
    const secondRide = await createRide();
    await (await ride.connect(driver).accept()).wait();
    await (await secondRide.connect(otherDriver).accept()).wait();
    const thirdRide = await createRide();
    await (await factory.setDriver(driver.address, false)).wait();
    await assert.rejects(thirdRide.connect(driver).accept(), /Driver not enabled/);
    for (const signer of [admin, passenger, outsider, otherDriver]) {
      await assert.rejects(ride.connect(signer).start(), /Driver only/);
    }
    await assert.rejects(secondRide.connect(driver).start(), /Driver only/);
    const deadline = (await ride.deadline()).toNumber();
    await network.provider.send("evm_setNextBlockTimestamp", [deadline - 1]);
    const receipt = await (await ride.connect(driver).start()).wait();
    assert.equal((await ethers.provider.getBlock(receipt.blockNumber)).timestamp, deadline - 1);
    assert.equal((await ride.deadline()).toNumber(), deadline - 1 + 900);
    assert.equal(await ride.state(), State.InProgress);
    assert.ok((await ride.credit()).isZero());
    assert.ok((await ethers.provider.getBalance(ride.address)).eq(fare));
    await assert.rejects(ride.connect(driver).start(), /Invalid state/);
    assert.equal(await secondRide.state(), State.Accepted);
  });

  it("rejects a start mined exactly at the deadline and preserves the refundable deposit", async function () {
    const ride = await createRide();
    await (await ride.connect(driver).accept()).wait();
    await network.provider.send("evm_setNextBlockTimestamp", [(await ride.deadline()).toNumber()]);
    await assert.rejects(ride.connect(driver).start({ gasLimit: 300000 }), /Deadline reached/);
    assert.equal(await ride.state(), State.Accepted);
    assert.ok((await ride.credit()).isZero());
    await (await factory.connect(outsider).expireRide(ride.address)).wait();
    await assertCredit(ride, passenger.address);
  });

  it("pays the driver the full fare independently of gas and other rides", async function () {
    const ride = await createRide();
    const otherRide = await createRide();
    await (await ride.connect(driver).accept()).wait();
    await (await ride.connect(driver).start()).wait();
    await assert.rejects(ride.connect(driver).complete(), /Passenger only/);
    await (await ride.connect(passenger).complete()).wait();
    await assertCredit(ride, driver.address);
    await assert.rejects(ride.connect(passenger).complete(), /Invalid state/);
    await assert.rejects(ride.connect(passenger).withdraw(), /Beneficiary only/);

    const before = await driver.getBalance();
    const receipt = await (await ride.connect(driver).withdraw()).wait();
    const gas = receipt.gasUsed.mul(receipt.effectiveGasPrice);
    assert.ok((await driver.getBalance()).add(gas).sub(before).eq(fare));
    await assert.rejects(ride.connect(driver).withdraw(), /No credit/);
    assert.equal(await otherRide.state(), State.Open);
    assert.ok((await ethers.provider.getBalance(otherRide.address)).eq(fare));
  });

  it("refunds the passenger on either permitted cancellation", async function () {
    const open = await createRide();
    await assert.rejects(open.connect(driver).cancel(), /Cancellation not allowed/);
    await (await open.connect(passenger).cancel()).wait();
    assert.equal(await open.state(), State.Cancelled);
    await assertCredit(open, passenger.address);

    const accepted = await createRide();
    await (await accepted.connect(driver).accept()).wait();
    await assert.rejects(accepted.connect(passenger).cancel(), /Cancellation not allowed/);
    await (await accepted.connect(driver).cancel()).wait();
    await assertCredit(accepted, passenger.address);
  });

  for (const phase of ["open", "accepted", "in progress"]) {
    it(`expires ${phase} rides at the deadline and credits the passenger`, async function () {
      const ride = await createRide();
      if (phase !== "open") await (await ride.connect(driver).accept()).wait();
      if (phase === "in progress") {
        await (await ride.connect(driver).start()).wait();
      }
      await assert.rejects(ride.connect(outsider).expire(), /Deadline pending/);
      const deadline = (await ride.deadline()).toNumber();
      await network.provider.send("evm_setNextBlockTimestamp", [deadline]);
      const receipt = await (await ride.connect(outsider).expire()).wait();
      assert.equal((await ethers.provider.getBlock(receipt.blockNumber)).timestamp, deadline);
      assert.equal(await ride.state(), State.Expired);
      await assertCredit(ride, passenger.address);
      await assert.rejects(ride.connect(outsider).expire(), /Already settled/);
    });
  }

  it("rejects an acceptance mined exactly at the deadline", async function () {
    const ride = await createRide();
    await network.provider.send("evm_setNextBlockTimestamp", [(await ride.deadline()).toNumber()]);
    await assert.rejects(ride.connect(driver).accept({ gasLimit: 300000 }), /Deadline reached/);
    assert.equal(await ride.state(), State.Open);
  });

  it("preserves the credit if ETH delivery fails", async function () {
    const rejecting = await (await ethers.getContractFactory("RejectingPassenger")).deploy();
    await rejecting.deployed();
    const ride = await rideFrom(await rejecting.request(factory.address, { value: fare }));
    await (await rejecting.cancel(ride.address)).wait();
    await assert.rejects(rejecting.withdraw(ride.address), /ETH transfer failed/);
    await assertCredit(ride, rejecting.address);
    assert.ok((await ethers.provider.getBalance(ride.address)).eq(fare));
  });

  describe("Factory expiration", function () {
    it("registers its rides and rejects zero addresses, accounts and rides from another factory", async function () {
      const ride = await createRide();
      assert.equal(await factory.isRide(ride.address), true);
      const foreignFactory = await (await ethers.getContractFactory("RideFactory")).deploy(300, 300, 900);
      const receipt = await (await foreignFactory.connect(passenger).createRide(1, 2, fare, { value: fare })).wait();
      const foreignAddress = receipt.events.find((event) => event.event === "RideCreated").args.ride;

      for (const address of [ethers.constants.AddressZero, outsider.address, factory.address, foreignAddress]) {
        assert.equal(await factory.isRide(address), false);
        await assert.rejects(factory.connect(outsider).expireRide(address), /Unknown ride/);
      }
      assert.equal(await ride.state(), State.Open);
    });

    for (const phase of ["open", "accepted", "in progress"]) {
      it(`expires an ${phase} ride through the factory and refunds only its passenger`, async function () {
        const ride = await createRide();
        const untouched = await createRide();
        if (phase !== "open") await (await ride.connect(driver).accept()).wait();
        if (phase === "in progress") {
          await (await ride.connect(driver).start()).wait();
        }
        const state = await ride.state();
        await assert.rejects(factory.connect(outsider).expireRide(ride.address), /Deadline pending/);
        assert.equal(await ride.state(), state);
        assert.ok((await ride.credit()).isZero());

        const deadline = (await ride.deadline()).toNumber();
        await network.provider.send("evm_setNextBlockTimestamp", [deadline]);
        const receipt = await (await factory.connect(outsider).expireRide(ride.address)).wait();
        assert.equal((await ethers.provider.getBlock(receipt.blockNumber)).timestamp, deadline);
        assert.equal(await ride.state(), State.Expired);
        await assertCredit(ride, passenger.address);
        const [event] = await ride.queryFilter(ride.filters.RideExpired(), receipt.blockNumber, receipt.blockNumber);
        assert.equal(event.address, ride.address);
        assert.equal(event.args.beneficiary, passenger.address);
        assert.ok(event.args.amount.eq(fare));
        assert.equal(await untouched.state(), State.Open);
        assert.ok((await ethers.provider.getBalance(untouched.address)).eq(fare));
        assert.ok((await ethers.provider.getBalance(factory.address)).isZero());
        await assert.rejects(ride.connect(outsider).withdraw(), /Beneficiary only/);

        const before = await passenger.getBalance();
        const withdrawal = await (await ride.connect(passenger).withdraw()).wait();
        const gas = withdrawal.gasUsed.mul(withdrawal.effectiveGasPrice);
        assert.ok((await passenger.getBalance()).add(gas).sub(before).eq(fare));
        assert.ok((await ride.credit()).isZero());
        await assert.rejects(ride.connect(passenger).withdraw(), /No credit/);
        await assert.rejects(factory.connect(outsider).expireRide(ride.address), /Already settled/);
      });
    }

    for (const outcome of ["completed", "cancelled"]) {
      it(`preserves a ${outcome} ride when expiration is attempted through the factory`, async function () {
        const ride = await createRide();
        if (outcome === "completed") {
          await (await ride.connect(driver).accept()).wait();
          await (await ride.connect(driver).start()).wait();
          await (await ride.connect(passenger).complete()).wait();
        } else {
          await (await ride.connect(passenger).cancel()).wait();
        }
        await network.provider.send("evm_setNextBlockTimestamp", [(await ride.deadline()).toNumber()]);
        await assert.rejects(factory.connect(outsider).expireRide(ride.address), /Already settled/);
        assert.equal(await ride.state(), outcome === "completed" ? State.Completed : State.Cancelled);
        await assertCredit(ride, outcome === "completed" ? driver.address : passenger.address);
      });
    }
  });
});
