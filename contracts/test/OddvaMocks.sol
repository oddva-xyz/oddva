// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {OddvaPoolHouse} from "../src/OddvaPoolHouse.sol";

/// @notice Stand-in for the v4 PoolManager: extsload returns one settable slot0 word for every slot.
contract OddvaMockPoolManager {
    bytes32 public word;

    function setSqrt(uint160 s) external {
        word = bytes32(uint256(s));
    }

    function extsload(bytes32) external view returns (bytes32) {
        return word;
    }
}

/// @notice A contract that tries to read the price (it must be refused: only plain wallets read).
contract OddvaContractReader {
    function read(OddvaPoolHouse h, uint256 id) external {
        h.recordPrice(id);
    }
}

/// @notice Stakes, then re-enters claim() from its receive hook.
contract OddvaReentrantClaimer {
    OddvaPoolHouse public h;
    uint256 public id;
    bool public tried;

    constructor(OddvaPoolHouse h_) {
        h = h_;
    }

    function stake(uint256 id_, uint8 side) external payable {
        id = id_;
        h.stake{value: msg.value}(id_, side);
    }

    function claim() external {
        h.claim(id);
    }

    receive() external payable {
        if (!tried) {
            tried = true;
            h.claim(id); // must revert (Reentrant), which makes the outer send fail
        }
    }
}

/// @notice Refuses HYPE: its own payout fails, nobody else is affected.
contract OddvaRefusingStaker {
    function stake(OddvaPoolHouse h, uint256 id, uint8 side) external payable {
        h.stake{value: msg.value}(id, side);
    }

    function claim(OddvaPoolHouse h, uint256 id) external {
        h.claim(id);
    }
}
