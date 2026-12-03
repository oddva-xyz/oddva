// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {OddvaPoolHouse} from "../src/OddvaPoolHouse.sol";
import {OddvaPayoutMath} from "../src/OddvaPayoutMath.sol";
import {OddvaMockPoolManager, OddvaContractReader, OddvaReentrantClaimer, OddvaRefusingStaker} from "./OddvaMocks.sol";

contract OddvaMathHarness {
    function payoutOf(uint256 s, uint256 w, uint256 l, uint16 f) external pure returns (uint256) {
        return OddvaPayoutMath.payoutOf(s, w, l, f);
    }

    function median3(uint256 a, uint256 b, uint256 c) external pure returns (uint256) {
        return OddvaPayoutMath.median3(a, b, c);
    }

    function mulDiv(uint256 a, uint256 b, uint256 d) external pure returns (uint256) {
        return OddvaPayoutMath.mulDiv(a, b, d);
    }

    function priceE6FromSqrt(uint160 s) external pure returns (uint256) {
        return OddvaPayoutMath.priceE6FromSqrt(s);
    }
}

contract OddvaPoolHouseTest is Test {
    OddvaPoolHouse house;
    OddvaMockPoolManager pm;
    OddvaMathHarness mh;

    // sqrtPriceX96 read from the real Elysium HYPE/USDC pool on 3 Dec 2026 (63.933289 USDC per HYPE)
    uint160 constant SQRT_REAL = 633494877326727676903107;
    uint128 constant PRICE_REAL = 63_933289;

    address creator = makeAddr("creator");
    address alice = makeAddr("alice");
    address bob = makeAddr("bob");
    address carol = makeAddr("carol");
    address reader = makeAddr("reader");

    uint64 lockT;
    uint64 resolveT;

    function setUp() public {
        vm.warp(1_800_000_000);
        pm = new OddvaMockPoolManager();
        pm.setSqrt(SQRT_REAL);
        house = new OddvaPoolHouse(address(pm), keccak256("pool"));
        mh = new OddvaMathHarness();
        lockT = uint64(block.timestamp + 1 hours);
        resolveT = uint64(block.timestamp + 2 hours);
        vm.deal(alice, 10_000 ether);
        vm.deal(bob, 10_000 ether);
        vm.deal(carol, 10_000 ether);
    }

    function _create(uint128 strike, uint16 fee) internal returns (uint256 id) {
        vm.prank(creator);
        id = house.createMarket(strike, lockT, resolveT, fee, 0);
    }

    function _read(uint256 id) internal returns (uint128) {
        vm.prank(reader, reader);
        return house.recordPrice(id);
    }

    function _readAll(uint256 id) internal {
        vm.warp(resolveT + 1);
        _read(id);
        vm.warp(resolveT + 601);
        _read(id);
        vm.warp(resolveT + 1201);
        _read(id);
    }

    // ------------------------------------------------------------------ math

    function test_priceFromRealSqrt() public view {
        assertEq(mh.priceE6FromSqrt(SQRT_REAL), PRICE_REAL);
        (uint128 p, uint160 s) = house.currentPrice();
        assertEq(p, PRICE_REAL);
        assertEq(s, SQRT_REAL);
    }

    function test_priceAtExtremesDoesNotOverflow() public view {
        // v4 MAX_SQRT_PRICE
        mh.priceE6FromSqrt(1461446703485210103287273052203988822378723970342);
        assertEq(mh.priceE6FromSqrt(4295128739), 0);
    }

    function test_orderExample_990_10_fee2pct() public view {
        // the order's example: 990 on YES, 10 on NO, fee 2 %: a 10 stake on YES gets 10 * 980 / 990
        uint256 got = mh.payoutOf(10 ether, 990 ether, 10 ether, 200);
        assertEq(got, uint256(10 ether) * 980 / 990);
        assertLt(got, 10 ether, "right, and still less than the stake");
        (uint256 r,,,) = house.quote(980 ether, 10 ether, 200, 1, 10 ether, 0, 0);
        assertEq(r, got);
    }

    function test_median3() public view {
        assertEq(mh.median3(1, 2, 3), 2);
        assertEq(mh.median3(3, 1, 2), 2);
        assertEq(mh.median3(2, 3, 1), 2);
        assertEq(mh.median3(5, 5, 1), 5);
        assertEq(mh.median3(9, 1, 1), 1);
    }

    function testFuzz_median3(uint256 a, uint256 b, uint256 c) public view {
        uint256 m = mh.median3(a, b, c);
        uint256 le = (a <= m ? 1 : 0) + (b <= m ? 1 : 0) + (c <= m ? 1 : 0);
        uint256 ge = (a >= m ? 1 : 0) + (b >= m ? 1 : 0) + (c >= m ? 1 : 0);
        assertGe(le, 2);
        assertGe(ge, 2);
        assertTrue(m == a || m == b || m == c);
    }

    function testFuzz_mulDivMatchesNaive(uint128 a, uint128 b, uint128 d) public view {
        vm.assume(d > 0);
        assertEq(mh.mulDiv(a, b, d), uint256(a) * b / d);
    }

    function testFuzz_mulDivFull(uint256 a, uint256 b) public view {
        // (a*b)/b == a whenever b > 0
        vm.assume(b > 0);
        assertEq(mh.mulDiv(a, b, b), a);
    }

    function test_mulDivOverflowReverts() public {
        vm.expectRevert(bytes("overflow"));
        mh.mulDiv(type(uint256).max, type(uint256).max, 1);
    }

    // ------------------------------------------------------------------ create

    function test_createRules() public {
        vm.startPrank(creator);
        vm.expectRevert(OddvaPoolHouse.BadStrike.selector);
        house.createMarket(0, lockT, resolveT, 100, 0);
        vm.expectRevert(OddvaPoolHouse.BadStrike.selector);
        house.createMarket(1e15 + 1, lockT, resolveT, 100, 0);
        vm.expectRevert(OddvaPoolHouse.BadFee.selector);
        house.createMarket(1, lockT, resolveT, 501, 0);
        vm.expectRevert(OddvaPoolHouse.BadTimes.selector);
        house.createMarket(1, uint64(block.timestamp + 299), resolveT, 100, 0);
        vm.expectRevert(OddvaPoolHouse.BadTimes.selector);
        house.createMarket(1, lockT, lockT - 1, 100, 0);
        vm.expectRevert(OddvaPoolHouse.BadTimes.selector);
        house.createMarket(1, lockT, lockT + 30 days + 1, 100, 0);
        vm.expectRevert(OddvaPoolHouse.BadTimes.selector);
        house.createMarket(1, uint64(block.timestamp + 91 days), uint64(block.timestamp + 91 days), 100, 0);
        vm.expectRevert(OddvaPoolHouse.OverCap.selector);
        house.createMarket(1, lockT, resolveT, 100, 1);
        uint256 id = house.createMarket(64_000000, lockT, resolveT, 500, 0);
        vm.stopPrank();
        assertEq(id, 1);
        OddvaPoolHouse.Market memory m = house.getMarket(1);
        assertEq(m.creator, creator);
        assertEq(m.feeBps, 500);
        assertEq(m.strikeE6, 64_000000);
    }

    function test_constructorNeedsLivePool() public {
        OddvaMockPoolManager empty = new OddvaMockPoolManager();
        vm.expectRevert(bytes("pool"));
        new OddvaPoolHouse(address(empty), bytes32(0));
        vm.expectRevert(bytes("pm"));
        new OddvaPoolHouse(address(0xBEEF), bytes32(0));
    }

    // ------------------------------------------------------------------ stake

    function test_stakeRules() public {
        uint256 id = _create(64_000000, 200);
        vm.prank(alice);
        vm.expectRevert(OddvaPoolHouse.BadSide.selector);
        house.stake{value: 1 ether}(id, 3);
        vm.prank(alice);
        vm.expectRevert(OddvaPoolHouse.StakeTooSmall.selector);
        house.stake{value: 1e14 - 1}(id, 1);
        vm.prank(alice);
        vm.expectRevert(OddvaPoolHouse.NoMarket.selector);
        house.stake{value: 1 ether}(9, 1);
        vm.prank(alice);
        house.stake{value: 2 ether}(id, 1);
        vm.prank(bob);
        house.stake{value: 1 ether}(id, 2);
        OddvaPoolHouse.Market memory m = house.getMarket(id);
        assertEq(m.yesPool, 2 ether);
        assertEq(m.noPool, 1 ether);
        assertEq(house.totalHeld(), 3 ether);
        assertEq(address(house).balance, 3 ether);
        vm.warp(lockT);
        vm.prank(carol);
        vm.expectRevert(OddvaPoolHouse.StakingClosed.selector);
        house.stake{value: 1 ether}(id, 2);
    }

    function test_cap() public {
        vm.prank(creator);
        uint256 id = house.createMarket(64_000000, lockT, resolveT, 0, 3 ether);
        vm.prank(alice);
        house.stake{value: 2 ether}(id, 1);
        vm.prank(bob);
        vm.expectRevert(OddvaPoolHouse.OverCap.selector);
        house.stake{value: 1 ether + 1}(id, 2);
        vm.prank(bob);
        house.stake{value: 1 ether}(id, 2);
    }

    function test_plainTransferRefused() public {
        vm.prank(alice);
        (bool ok,) = address(house).call{value: 1 ether}("");
        assertFalse(ok);
    }

    // ------------------------------------------------------------------ readings

    function test_readingRules() public {
        uint256 id = _create(64_000000, 200);
        vm.prank(alice);
        house.stake{value: 1 ether}(id, 1);
        // one-sided: nothing to read
        vm.warp(resolveT);
        vm.prank(reader, reader);
        vm.expectRevert(OddvaPoolHouse.OneSided.selector);
        house.recordPrice(id);

        vm.warp(1_800_000_000);
        uint256 id2 = _create(64_000000, 200);
        vm.prank(alice);
        house.stake{value: 1 ether}(id2, 1);
        vm.prank(bob);
        house.stake{value: 1 ether}(id2, 2);
        vm.prank(reader, reader);
        vm.expectRevert(OddvaPoolHouse.NotReadingTime.selector);
        house.recordPrice(id2);
        vm.warp(resolveT);
        assertEq(_read(id2), PRICE_REAL);
        vm.prank(reader, reader);
        vm.expectRevert(OddvaPoolHouse.SlotTaken.selector);
        house.recordPrice(id2);
        vm.warp(resolveT + 3 * 600);
        vm.prank(reader, reader);
        vm.expectRevert(OddvaPoolHouse.NotReadingTime.selector);
        house.recordPrice(id2);
    }

    function test_contractsCannotRead() public {
        uint256 id = _create(64_000000, 200);
        vm.prank(alice);
        house.stake{value: 1 ether}(id, 1);
        vm.prank(bob);
        house.stake{value: 1 ether}(id, 2);
        vm.warp(resolveT);
        OddvaContractReader c = new OddvaContractReader();
        vm.prank(reader, reader);
        vm.expectRevert(OddvaPoolHouse.OnlyWallets.selector);
        c.read(house, id);
        // a call where sender != origin is refused too
        vm.prank(alice, bob);
        vm.expectRevert(OddvaPoolHouse.OnlyWallets.selector);
        house.recordPrice(id);
        // an account with code (e.g. a delegated wallet) is refused even as origin
        vm.etch(carol, hex"ef0100000000000000000000000000000000000000beef");
        vm.prank(carol, carol);
        vm.expectRevert(OddvaPoolHouse.OnlyWallets.selector);
        house.recordPrice(id);
    }

    // ------------------------------------------------------------------ settle + claim

    function test_fullFlowYesWins() public {
        uint256 id = _create(60_000000, 200); // strike 60, price 63.93 -> YES
        vm.prank(alice);
        house.stake{value: 3 ether}(id, 1);
        vm.prank(carol);
        house.stake{value: 1 ether}(id, 1);
        vm.prank(bob);
        house.stake{value: 6 ether}(id, 2);
        vm.warp(lockT);
        vm.expectRevert(OddvaPoolHouse.NotReady.selector);
        house.settle(id);
        assertEq(house.phase(id), 1);
        _readAll(id);
        assertEq(house.phase(id), 3);
        house.settle(id);
        OddvaPoolHouse.Market memory m = house.getMarket(id);
        assertEq(m.state, 1);
        assertEq(m.outcome, 1);
        assertEq(m.settlePriceE6, PRICE_REAL);
        assertEq(m.feeAmount, 0.2 ether);
        // distributable 9.8; alice 3/4, carol 1/4
        uint256 a0 = alice.balance;
        vm.prank(alice);
        house.claim(id);
        assertEq(alice.balance - a0, 7.35 ether);
        vm.prank(carol);
        house.claim(id);
        vm.prank(bob);
        vm.expectRevert(OddvaPoolHouse.NothingToClaim.selector);
        house.claim(id);
        vm.prank(alice);
        vm.expectRevert(OddvaPoolHouse.NothingToClaim.selector);
        house.claim(id);
        vm.prank(alice);
        vm.expectRevert(OddvaPoolHouse.NotCreator.selector);
        house.claimFee(id);
        uint256 c0 = creator.balance;
        vm.prank(creator);
        house.claimFee(id);
        assertEq(creator.balance - c0, 0.2 ether);
        vm.prank(creator);
        vm.expectRevert(OddvaPoolHouse.NothingToClaim.selector);
        house.claimFee(id);
        assertEq(address(house).balance, house.totalHeld());
        assertEq(address(house).balance, 0);
    }

    function test_noWinsOnMedian_oneManipulatedReadingIgnored() public {
        uint256 id = _create(64_000000, 100); // strike 64, real 63.93 -> NO
        vm.prank(alice);
        house.stake{value: 1 ether}(id, 1);
        vm.prank(bob);
        house.stake{value: 1 ether}(id, 2);
        vm.warp(resolveT + 1);
        _read(id);
        // someone pushes the pool up for one reading
        pm.setSqrt(SQRT_REAL * 2);
        vm.warp(resolveT + 601);
        _read(id);
        pm.setSqrt(SQRT_REAL);
        vm.warp(resolveT + 1201);
        _read(id);
        house.settle(id);
        assertEq(house.getMarket(id).outcome, 2);
    }

    function test_strikeEqualIsYes() public {
        uint256 id = _create(PRICE_REAL, 0);
        vm.prank(alice);
        house.stake{value: 1 ether}(id, 1);
        vm.prank(bob);
        house.stake{value: 1 ether}(id, 2);
        _readAll(id);
        house.settle(id);
        assertEq(house.getMarket(id).outcome, 1);
        // fee 0: winner takes the whole pool
        vm.prank(alice);
        assertEq(house.claim(id), 2 ether);
        vm.prank(creator);
        vm.expectRevert(OddvaPoolHouse.NothingToClaim.selector);
        house.claimFee(id);
    }

    function test_voidOneSidedRefundsInFull() public {
        uint256 id = _create(64_000000, 500);
        vm.prank(alice);
        house.stake{value: 1 ether}(id, 1);
        vm.prank(alice);
        house.stake{value: 2 ether}(id, 1);
        vm.expectRevert(OddvaPoolHouse.NotReady.selector);
        house.settle(id);
        vm.warp(lockT);
        assertEq(house.phase(id), 3);
        house.settle(id);
        assertEq(house.getMarket(id).state, 2);
        assertEq(house.getMarket(id).voidReason, 1);
        uint256 a0 = alice.balance;
        vm.prank(alice);
        house.claim(id);
        assertEq(alice.balance - a0, 3 ether);
        vm.prank(creator);
        vm.expectRevert(OddvaPoolHouse.NothingToClaim.selector);
        house.claimFee(id);
    }

    function test_voidMissedReading() public {
        uint256 id = _create(64_000000, 300);
        vm.prank(alice);
        house.stake{value: 1 ether}(id, 1);
        vm.prank(bob);
        house.stake{value: 4 ether}(id, 2);
        vm.prank(bob);
        house.stake{value: 1 ether}(id, 1);
        vm.warp(resolveT + 10);
        _read(id);
        vm.expectRevert(OddvaPoolHouse.NotReady.selector);
        house.settle(id);
        assertEq(house.phase(id), 2);
        vm.warp(resolveT + 1200); // slot 1 passed empty
        house.settle(id);
        assertEq(house.getMarket(id).voidReason, 2);
        vm.prank(bob);
        assertEq(house.claim(id), 5 ether);
        vm.prank(alice);
        assertEq(house.claim(id), 1 ether);
        assertEq(address(house).balance, 0);
        vm.expectRevert(OddvaPoolHouse.NotOpen.selector);
        house.settle(id);
        vm.prank(alice);
        vm.expectRevert(OddvaPoolHouse.NotOpen.selector);
        house.stake{value: 1 ether}(id, 1);
    }

    function test_creatorHasNoCancelOrChange() public {
        // the house has no function that lets a creator, or anyone, cancel a market or move stakes
        uint256 id = _create(64_000000, 300);
        vm.prank(alice);
        house.stake{value: 1 ether}(id, 1);
        vm.prank(creator);
        (bool ok,) = address(house).call(abi.encodeWithSignature("cancel(uint256)", id));
        assertFalse(ok);
        vm.prank(creator);
        (ok,) = address(house).call(abi.encodeWithSignature("withdraw(uint256)", id));
        assertFalse(ok);
        assertEq(address(house).balance, 1 ether);
    }

    function test_reentrantClaimCannotDrain() public {
        uint256 id = _create(60_000000, 0);
        OddvaReentrantClaimer r = new OddvaReentrantClaimer(house);
        r.stake{value: 1 ether}(id, 1);
        vm.prank(bob);
        house.stake{value: 1 ether}(id, 2);
        vm.prank(alice);
        house.stake{value: 1 ether}(id, 1);
        _readAll(id);
        house.settle(id);
        vm.expectRevert(OddvaPoolHouse.SendFailed.selector);
        r.claim();
        assertEq(address(house).balance, 3 ether);
        vm.prank(alice);
        assertEq(house.claim(id), 1.5 ether);
    }

    function test_refusingReceiverOnlyHurtsItself() public {
        uint256 id = _create(60_000000, 0);
        OddvaRefusingStaker s = new OddvaRefusingStaker();
        s.stake{value: 1 ether}(house, id, 1);
        vm.prank(alice);
        house.stake{value: 1 ether}(id, 1);
        vm.prank(bob);
        house.stake{value: 2 ether}(id, 2);
        _readAll(id);
        house.settle(id);
        vm.expectRevert(OddvaPoolHouse.SendFailed.selector);
        s.claim(house, id);
        vm.prank(alice);
        assertEq(house.claim(id), 2 ether);
    }

    function test_previewMatchesClaim() public {
        uint256 id = _create(60_000000, 250);
        vm.prank(bob);
        house.stake{value: 7 ether}(id, 2);
        vm.prank(carol);
        house.stake{value: 2 ether}(id, 1);
        (uint256 ifRight, uint256 ifWrong, uint256 ifVoid, bool v) = house.previewStake(id, 1, 1 ether, 0, 0);
        assertEq(ifWrong, 0);
        assertEq(ifVoid, 1 ether);
        assertFalse(v);
        vm.prank(alice);
        house.stake{value: 1 ether}(id, 1);
        _readAll(id);
        house.settle(id);
        vm.prank(alice);
        assertEq(house.claim(id), ifRight);
    }

    function test_previewWithLateStakes() public {
        uint256 id = _create(60_000000, 200);
        vm.prank(bob);
        house.stake{value: 10 ether}(id, 2);
        (uint256 before,,,) = house.previewStake(id, 1, 1 ether, 0, 0);
        (uint256 afterYes,,,) = house.previewStake(id, 1, 1 ether, 20 ether, 0);
        (uint256 afterNo,,,) = house.previewStake(id, 1, 1 ether, 0, 20 ether);
        assertLt(afterYes, before, "late stakes on your side shrink your payout");
        assertGt(afterNo, before, "late stakes on the other side grow it");
        (uint256 r,,, bool voids) = house.previewStake(id, 2, 1 ether, 0, 0);
        assertTrue(voids, "only NO: voids at lock");
        assertEq(r, 1 ether);
    }

    // ------------------------------------------------------------------ fuzz: payouts never exceed the pool

    function testFuzz_payoutsSumWithinPool(uint96 a, uint96 b, uint96 c, uint96 d, uint16 fee, bool yesWins) public {
        fee = uint16(bound(fee, 0, 500));
        uint256 sa = bound(a, 1e14, 1e24);
        uint256 sb = bound(b, 1e14, 1e24);
        uint256 sc = bound(c, 1e14, 1e24);
        uint256 sd = bound(d, 1e14, 1e24);
        vm.deal(alice, sa);
        vm.deal(bob, sb);
        vm.deal(carol, sc);
        address dave = makeAddr("dave");
        vm.deal(dave, sd);
        vm.prank(creator);
        uint256 id = house.createMarket(yesWins ? 1 : 1e15, lockT, resolveT, fee, 0);
        vm.prank(alice);
        house.stake{value: sa}(id, 1);
        vm.prank(bob);
        house.stake{value: sb}(id, 1);
        vm.prank(carol);
        house.stake{value: sc}(id, 2);
        vm.prank(dave);
        house.stake{value: sd}(id, 2);
        _readAll(id);
        house.settle(id);
        address[4] memory who = [alice, bob, carol, dave];
        uint256 paid;
        for (uint256 i; i < 4; i++) {
            (uint128 amt,) = house.claimableOf(id, who[i]);
            if (amt > 0) {
                vm.prank(who[i]);
                paid += house.claim(id);
            }
        }
        uint256 total = sa + sb + sc + sd;
        uint256 feeAmt = total * fee / 10_000;
        if (feeAmt > 0) {
            vm.prank(creator);
            paid += house.claimFee(id);
        }
        assertLe(paid, total);
        assertGe(paid + 2, total, "at most 1 wei of dust per winner");
        assertEq(address(house).balance, house.totalHeld());
    }
}
