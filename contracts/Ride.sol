// SPDX-License-Identifier: MIT
pragma solidity 0.8.17;

import "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";

interface IDriverRegistry {
    function isDriver(address account) external view returns (bool);
}

contract Ride is EIP712, ReentrancyGuard {
    enum State { Open, Accepted, InProgress, Completed, Cancelled, Expired }

    bytes32 public constant START_TYPEHASH =
        keccak256("StartRide(address driver,uint256 deadline)");

    IDriverRegistry public immutable registry;
    address public immutable passenger;
    uint16 public immutable origin;
    uint16 public immutable destination;
    uint256 public immutable fare;
    uint32 public immutable startWindow;
    uint32 public immutable completionWindow;

    State public state;
    address public driver;
    uint256 public deadline;
    address public beneficiary;
    uint256 public credit;

    event RideAccepted(address indexed driver, uint256 deadline);
    event RideStarted(uint256 deadline);
    event RideCompleted(address indexed beneficiary, uint256 amount);
    event RideCancelled(address indexed beneficiary, uint256 amount);
    event RideExpired(address indexed beneficiary, uint256 amount);
    event CreditWithdrawn(address indexed beneficiary, uint256 amount);

    constructor(
        address passenger_,
        uint16 origin_,
        uint16 destination_,
        uint32 acceptWindow_,
        uint32 startWindow_,
        uint32 completionWindow_
    ) payable EIP712("Ride", "1") {
        require(msg.value != 0, "Zero fare");
        registry = IDriverRegistry(msg.sender);
        passenger = passenger_;
        origin = origin_;
        destination = destination_;
        fare = msg.value;
        startWindow = startWindow_;
        completionWindow = completionWindow_;
        deadline = block.timestamp + acceptWindow_;
    }

    modifier beforeDeadline(State expected) {
        require(state == expected, "Invalid state");
        require(block.timestamp < deadline, "Deadline reached");
        _;
    }

    function accept() external beforeDeadline(State.Open) {
        require(msg.sender != passenger, "Passenger cannot accept");
        require(registry.isDriver(msg.sender), "Driver not enabled");
        driver = msg.sender;
        state = State.Accepted;
        deadline = block.timestamp + startWindow;
        emit RideAccepted(driver, deadline);
    }

    function start(bytes calldata authorization) external beforeDeadline(State.Accepted) {
        require(msg.sender == driver, "Driver only");
        bytes32 dataHash = keccak256(abi.encode(START_TYPEHASH, driver, deadline));
        require(
            ECDSA.recover(_hashTypedDataV4(dataHash), authorization) == passenger,
            "Invalid boarding authorization"
        );
        state = State.InProgress;
        deadline = block.timestamp + completionWindow;
        emit RideStarted(deadline);
    }

    function complete() external beforeDeadline(State.InProgress) {
        require(msg.sender == passenger, "Passenger only");
        _settle(State.Completed, driver);
        emit RideCompleted(driver, fare);
    }

    function cancel() external {
        require(block.timestamp < deadline, "Deadline reached");
        require(
            (state == State.Open && msg.sender == passenger) ||
            (state == State.Accepted && msg.sender == driver),
            "Cancellation not allowed"
        );
        _settle(State.Cancelled, passenger);
        emit RideCancelled(passenger, fare);
    }

    function expire() external {
        require(uint256(state) <= uint256(State.InProgress), "Already settled");
        require(block.timestamp >= deadline, "Deadline pending");
        _settle(State.Expired, passenger);
        emit RideExpired(passenger, fare);
    }

    function withdraw() external nonReentrant {
        require(msg.sender == beneficiary, "Beneficiary only");
        uint256 amount = credit;
        require(amount != 0, "No credit");
        credit = 0;
        (bool success, ) = payable(msg.sender).call{value: amount}("");
        require(success, "ETH transfer failed");
        emit CreditWithdrawn(msg.sender, amount);
    }

    function _settle(State finalState, address recipient) private {
        state = finalState;
        beneficiary = recipient;
        credit = fare;
    }
}
