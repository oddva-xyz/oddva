// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// @title OddvaPayoutMath
/// @notice Pure arithmetic shared by OddvaPoolHouse and the site: fee, payout per side, payout preview with later stakes,
///         median of three readings and the HYPE/USDC price read from a Uniswap v4 sqrtPriceX96.
///         Every function is pure, so the site can run the exact same code through eth_call and compare it with its own math.
library OddvaPayoutMath {
    uint256 internal constant BPS = 10_000;

    uint8 internal constant YES = 1;
    uint8 internal constant NO = 2;

    /// @notice Fee taken from the whole pool when a market resolves (never on a void market). Rounds down.
    function feeOf(uint256 total, uint16 feeBps) internal pure returns (uint256) {
        return (total * feeBps) / BPS;
    }

    /// @notice What one winning stake receives: stake * (pool after fee) / winning side. Rounds down.
    /// @dev Returns 0 when the winning side is empty (such a market is void, not resolved).
    function payoutOf(uint256 stake, uint256 winPool, uint256 losePool, uint16 feeBps) internal pure returns (uint256) {
        if (winPool == 0) return 0;
        uint256 total = winPool + losePool;
        uint256 dist = total - feeOf(total, feeBps);
        return mulDiv(stake, dist, winPool);
    }

    /// @notice Preview for a new stake of `amount` on `side`, after others add `addYes` / `addNo` before lock.
    /// @return ifRight what comes back if `side` wins (0 if the other side would still be empty: that market voids)
    /// @return ifWrong always 0: the losing side gets nothing back
    /// @return ifVoid  the full stake: a void market refunds every stake without a fee
    /// @return voidsIfLockedNow true when one side would still be empty at lock with these numbers
    function preview(
        uint256 yesPool,
        uint256 noPool,
        uint16 feeBps,
        uint8 side,
        uint256 amount,
        uint256 addYes,
        uint256 addNo
    ) internal pure returns (uint256 ifRight, uint256 ifWrong, uint256 ifVoid, bool voidsIfLockedNow) {
        require(side == YES || side == NO, "side");
        uint256 y = yesPool + addYes + (side == YES ? amount : 0);
        uint256 n = noPool + addNo + (side == NO ? amount : 0);
        voidsIfLockedNow = (y == 0 || n == 0);
        ifWrong = 0;
        ifVoid = amount;
        if (voidsIfLockedNow) {
            ifRight = amount; // a one-sided market voids and refunds
        } else {
            ifRight = side == YES ? payoutOf(amount, y, n, feeBps) : payoutOf(amount, n, y, feeBps);
        }
    }

    /// @notice Median of three values.
    function median3(uint256 a, uint256 b, uint256 c) internal pure returns (uint256) {
        if (a > b) (a, b) = (b, a);
        if (b > c) (b, c) = (c, b);
        if (a > b) (a, b) = (b, a);
        return b;
    }

    /// @notice USDC (6 decimals) per 1 HYPE (18 decimals) from a v4 pool whose currency0 is native HYPE and currency1 USDC.
    ///         price(raw1/raw0) = sqrtPriceX96^2 / 2^192, so per 1e18 raw0: sqrt^2 * 1e18 / 2^192. Rounds down.
    function priceE6FromSqrt(uint160 sqrtPriceX96) internal pure returns (uint256) {
        uint256 s = uint256(sqrtPriceX96);
        uint256 p = mulDiv(s, s, 1 << 64);
        return mulDiv(p, 1e18, 1 << 128);
    }

    /// @notice floor(a * b / d) with a 512-bit intermediate product. Reverts when d == 0 or the result does not fit 256 bits.
    function mulDiv(uint256 a, uint256 b, uint256 d) internal pure returns (uint256 result) {
        uint256 prod0;
        uint256 prod1;
        assembly {
            let mm := mulmod(a, b, not(0))
            prod0 := mul(a, b)
            prod1 := sub(sub(mm, prod0), lt(mm, prod0))
        }
        if (prod1 == 0) {
            require(d > 0, "div0");
            return prod0 / d;
        }
        require(d > prod1, "overflow");
        uint256 remainder;
        assembly {
            remainder := mulmod(a, b, d)
            prod1 := sub(prod1, gt(remainder, prod0))
            prod0 := sub(prod0, remainder)
        }
        unchecked {
        uint256 twos = d & (~d + 1);
        assembly {
            d := div(d, twos)
            prod0 := div(prod0, twos)
            twos := add(div(sub(0, twos), twos), 1)
        }
        prod0 |= prod1 * twos;
        uint256 inv = (3 * d) ^ 2;
        inv *= 2 - d * inv;
        inv *= 2 - d * inv;
        inv *= 2 - d * inv;
        inv *= 2 - d * inv;
        inv *= 2 - d * inv;
        inv *= 2 - d * inv;
        result = prod0 * inv;
        }
    }
}
