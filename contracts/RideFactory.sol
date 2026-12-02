// SPDX-License-Identifier: MIT
pragma solidity 0.8.17;

import "./Ride.sol";

contract RideFactory is IDriverRegistry {
    uint16 public constant ZONE_COUNT = 4;
    address public immutable administrator;
    uint32 public immutable acceptWindow;
    uint32 public immutable startWindow;
    uint32 public immutable completionWindow;
    mapping(address => bool) public override isDriver;
    mapping(address => bool) public isRide;

    event DriverStatusChanged(address indexed driver, bool enabled);
    event RideCreated(address indexed ride, address indexed passenger);

    constructor(uint32 acceptWindow_, uint32 startWindow_, uint32 completionWindow_) {
        require(acceptWindow_ != 0 && startWindow_ != 0 && completionWindow_ != 0, "Zero duration");
        administrator = msg.sender;
        acceptWindow = acceptWindow_;
        startWindow = startWindow_;
        completionWindow = completionWindow_;
    }

    function setDriver(address driver, bool enabled) external {
        require(msg.sender == administrator, "Administrator only");
        require(driver != address(0), "Invalid driver");
        isDriver[driver] = enabled;
        emit DriverStatusChanged(driver, enabled);
    }

    function createRide(uint16 origin, uint16 destination, uint256 fare) external payable returns (Ride ride) {
        require(origin > 0 && origin <= ZONE_COUNT, "Invalid origin");
        require(destination > 0 && destination <= ZONE_COUNT, "Invalid destination");
        require(fare > 0 && msg.value == fare, "Invalid deposit");
        ride = new Ride{value: fare}(
            msg.sender, origin, destination, acceptWindow, startWindow, completionWindow
        );
        isRide[address(ride)] = true;
        emit RideCreated(address(ride), msg.sender);
    }

    function expireRide(address ride) external {
        require(isRide[ride], "Unknown ride");
        Ride(ride).expire();
    }
}
