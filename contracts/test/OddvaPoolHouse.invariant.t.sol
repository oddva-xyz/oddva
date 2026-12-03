// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {OddvaPoolHouse} from "../src/OddvaPoolHouse.sol";
import {OddvaMockPoolManager} from "./OddvaMocks.sol";

/// @notice Random creates, stakes, price moves, readings, settles and claims by several wallets.
contract OddvaHandler is Test {
    OddvaPoolHouse public house;
    OddvaMockPoolManager public pm;
    address[] public actors;
    uint256 public ghostStaked;
    uint256 public ghostPaid;

    constructor(OddvaPoolHouse h, OddvaMockPoolManager p) {
        house = h;
        pm = p;
        for (uint256 i; i < 5; i++) {
            address a = makeAddr(string(abi.encodePacked("actor", i)));
            actors.push(a);
            vm.deal(a, 1e30);
        }
    }

    function actorCount() external view returns (uint256) {
        return actors.length;
    }

    function create(uint256 who, uint128 strike, uint16 fee, uint32 lead, uint32 gap, uint128 cap) external {
        address a = actors[who % actors.length];
        strike = uint128(bound(strike, 50_000000, 80_000000));
        fee = uint16(bound(fee, 0, 500));
        lead = uint32(bound(lead, 300, 3 days));
        gap = uint32(bound(gap, 0, 2 days));
        cap = cap % 3 == 0 ? uint128(bound(cap, 1 ether, 1000 ether)) : 0;
        vm.prank(a);
        house.createMarket(strike, uint64(block.timestamp + lead), uint64(block.timestamp + lead + gap), fee, cap);
    }

    function stake(uint256 who, uint256 id, bool yes, uint96 amt) external {
        if (house.marketCount() == 0) return;
        id = bound(id, 1, house.marketCount());
        address a = actors[who % actors.length];
        uint256 v = bound(amt, 1e14, 100 ether);
        vm.prank(a);
        try house.stake{value: v}(id, yes ? 1 : 2) {
            ghostStaked += v;
        } catch {}
    }

    function movePrice(uint96 seed) external {
        uint256 base = 633494877326727676903107;
        pm.setSqrt(uint160(base * (80 + (seed % 40)) / 100));
    }

    function warp(uint32 dt) external {
        vm.warp(block.timestamp + bound(dt, 1, 2 hours));
    }

    function read(uint256 who, uint256 id) external {
        if (house.marketCount() == 0) return;
        id = bound(id, 1, house.marketCount());
        address a = actors[who % actors.length];
        vm.prank(a, a);
        try house.recordPrice(id) {} catch {}
    }

    function settle(uint256 id) external {
        if (house.marketCount() == 0) return;
        id = bound(id, 1, house.marketCount());
        try house.settle(id) {} catch {}
    }

    function claim(uint256 who, uint256 id) external {
        if (house.marketCount() == 0) return;
        id = bound(id, 1, house.marketCount());
        address a = actors[who % actors.length];
        vm.prank(a);
        try house.claim(id) returns (uint128 got) {
            ghostPaid += got;
        } catch {}
        vm.prank(a);
        try house.claimFee(id) returns (uint128 fee) {
            ghostPaid += fee;
        } catch {}
    }
}

contract OddvaPoolHouseInvariantTest is Test {
    OddvaPoolHouse house;
    OddvaHandler handler;

    function setUp() public {
        vm.warp(1_800_000_000);
        OddvaMockPoolManager pm = new OddvaMockPoolManager();
        pm.setSqrt(633494877326727676903107);
        house = new OddvaPoolHouse(address(pm), keccak256("pool"));
        handler = new OddvaHandler(house, pm);
        targetContract(address(handler));
    }

    /// balance == every stake minus every payment (no HYPE appears or disappears)
    function invariant_balanceEqualsHeld() public view {
        assertEq(address(house).balance, house.totalHeld());
        assertEq(house.totalHeld(), handler.ghostStaked() - handler.ghostPaid());
    }

    /// what is still claimable by every actor plus unclaimed fees never exceeds what the house holds
    function invariant_obligationsCovered() public view {
        uint256 owed;
        uint256 n = house.marketCount();
        for (uint256 id = 1; id <= n; id++) {
            OddvaPoolHouse.Market memory m = house.getMarket(id);
            for (uint256 i; i < handler.actorCount(); i++) {
                (uint128 amt,) = house.claimableOf(id, handler.actors(i));
                owed += amt;
            }
            if (m.state == 1 && !m.feeClaimed) owed += m.feeAmount;
            if (m.state == 0) owed += uint256(m.yesPool) + m.noPool;
        }
        assertLe(owed, address(house).balance);
    }

    /// per market: paid out never exceeds the pool
    function invariant_paidWithinPool() public view {
        uint256 n = house.marketCount();
        for (uint256 id = 1; id <= n; id++) {
            OddvaPoolHouse.Market memory m = house.getMarket(id);
            assertLe(m.paidOut, uint256(m.yesPool) + m.noPool);
        }
    }
}
