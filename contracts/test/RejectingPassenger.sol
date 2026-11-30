// SPDX-License-Identifier: MIT
pragma solidity 0.8.17;

import "../RideFactory.sol";

contract RejectingPassenger {
    function request(RideFactory factory) external payable returns (Ride) {
        return factory.createRide{value: msg.value}(1, 2, msg.value);
    }

    function cancel(Ride ride) external {
        ride.cancel();
    }

    function withdraw(Ride ride) external {
        ride.withdraw();
    }
}
