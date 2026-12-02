const { artifacts } = require("hardhat");
const { exportAbis } = require("./lib/deployment");
const { reportError } = require("./lib/settings");

exportAbis(artifacts).then(() => console.log("ABIs exported to shared/abi.")).catch(reportError);
