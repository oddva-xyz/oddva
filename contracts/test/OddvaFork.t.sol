// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {OddvaPoolHouse} from "../src/OddvaPoolHouse.sol";

/// @notice Runs against the real Elysium chain: FORK_RPC=https://rpc.elysium.kinetiq.xyz forge test --match-contract Fork --evm-version cancun
contract OddvaForkTest is Test {
    address constant PM = 0xE2e105d3F7209A9DA11f83cCf3E7398a753823F1;
    bytes32 constant POOL = 0xb3032695ffb0a66e6342876dd2386835471466cb2bb70f341947d98a69e265cc;
    OddvaPoolHouse house;
    bool on;

    function setUp() public {
        string memory rpc = vm.envOr("FORK_RPC", string(""));
        if (bytes(rpc).length == 0) return;
        vm.createSelectFork(rpc);
        on = true;
        house = new OddvaPoolHouse(PM, POOL);
    }

    function test_fork_chainAndPool() public view {
        if (!on) return;
        assertEq(block.chainid, 99901);
        (uint128 p, uint160 s) = house.currentPrice();
        assertGt(s, 0);
        // a sane HYPE price band in USDC (catches a wrong slot or wrong currency order)
        assertGt(p, 1_000000);
        assertLt(p, 10_000_000000);
        bytes32 w = IExt(PM).extsload(keccak256(abi.encode(POOL, uint256(6))));
        assertEq(uint160(uint256(w)), s);
    }

    function test_fork_fullMarketOnRealPool() public {
        if (!on) return;
        (uint128 p,) = house.currentPrice();
        address a = makeAddr("a");
        address b = makeAddr("b");
        address r = makeAddr("r");
        vm.deal(a, 10 ether);
        vm.deal(b, 10 ether);
        uint64 lockT = uint64(block.timestamp + 600);
        uint64 resT = lockT + 60;
        uint256 id = house.createMarket(p - 1, lockT, resT, 200, 0); // strike just under the live price
        vm.prank(a);
        house.stake{value: 1 ether}(id, 1);
        vm.prank(b);
        house.stake{value: 1 ether}(id, 2);
        for (uint256 k; k < 3; k++) {
            vm.warp(resT + k * 600 + 5);
            vm.prank(r, r);
            house.recordPrice(id);
        }
        house.settle(id);
        OddvaPoolHouse.Market memory m = house.getMarket(id);
        assertEq(m.state, 1);
        assertEq(m.outcome, 1, "pool untouched: the price stays above the strike");
        vm.prank(a);
        assertEq(house.claim(id), 1.96 ether);
    }

    function test_fork_deployGas() public {
        if (!on) return;
        uint256 g = gasleft();
        new OddvaPoolHouse(PM, POOL);
        emit log_named_uint("deploy gas (approx, in-test)", g - gasleft());
    }
}

interface IExt {
    function extsload(bytes32) external view returns (bytes32);
}
