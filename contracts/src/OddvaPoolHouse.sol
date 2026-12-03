// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {OddvaPayoutMath} from "./OddvaPayoutMath.sol";

/// @notice The one PoolManager function the house reads: raw storage of a Uniswap v4 pool.
interface IOddvaPoolReader {
    function extsload(bytes32 slot) external view returns (bytes32);
}

/// @title OddvaPoolHouse
/// @notice YES/NO pools on Elysium that resolve from on-chain data only.
///         Every market asks one structured question: "Is the HYPE/USDC price in this Uniswap v4 pool at or above
///         <strike> at <resolveTime>?" Stakes are native HYPE. Staking closes at lockTime. From resolveTime on, three
///         readings of the pool price are recorded, one per 10-minute slot, by any plain wallet (not a contract). The
///         median of the three decides YES (median >= strike) or NO. The fee (fixed at creation, at most 5 %) goes to
///         the market's creator and is only taken when a market resolves.
///         A market is VOID and refunds every stake in full when one side is empty at lock, or when any reading slot
///         passes without a reading.
/// @dev    No owner, no admin, no pause, no upgrade. The creator cannot cancel or change a market after creating it.
///         Nobody can move a staker's HYPE except the staker claiming their own payout or refund.
///         Compiled for Paris (no PUSH0 / MCOPY / TSTORE) for Elysium.
contract OddvaPoolHouse {
    using OddvaPayoutMath for uint256;

    // ----------------------------------------------------------------------------------------------- constants

    uint16 public constant MAX_FEE_BPS = 500; // 5 %
    uint64 public constant READ_SLOT = 600; // seconds per reading slot
    uint8 public constant READS = 3;
    uint64 public constant MIN_LOCK_LEAD = 300; // lock at least 5 minutes after creation
    uint64 public constant MAX_LOCK_LEAD = 90 days;
    uint64 public constant MAX_RESOLVE_GAP = 30 days; // resolveTime at most 30 days after lockTime
    uint128 public constant MIN_STAKE = 1e14; // 0.0001 HYPE
    uint128 public constant MAX_STRIKE_E6 = 1e15; // 1,000,000,000 USDC per HYPE

    uint8 public constant SIDE_YES = 1;
    uint8 public constant SIDE_NO = 2;

    uint8 public constant STATE_OPEN = 0; // staking, locked or reading: see phase()
    uint8 public constant STATE_RESOLVED = 1;
    uint8 public constant STATE_VOID = 2;

    uint8 public constant VOID_ONE_SIDED = 1;
    uint8 public constant VOID_MISSED_READING = 2;

    // ----------------------------------------------------------------------------------------------- immutables

    /// @notice Uniswap v4 PoolManager on Elysium that holds the HYPE/USDC pool.
    address public immutable poolManager;
    /// @notice v4 pool id of the price source (HYPE native / USDC, fee 0.30 %, tick spacing 60, no hooks).
    bytes32 public immutable poolId;
    /// @dev keccak256(abi.encode(poolId, 6)): PoolManager._pools[poolId]; slot0 sits at +0.
    bytes32 internal immutable poolStateSlot;

    // ----------------------------------------------------------------------------------------------- storage

    struct Market {
        address creator; // receives the fee; set once
        uint16 feeBps; // fixed at creation, <= MAX_FEE_BPS
        uint8 state;
        uint8 outcome; // SIDE_YES / SIDE_NO once resolved
        uint8 voidReason;
        bool feeClaimed;
        uint64 lockTime;
        uint64 resolveTime;
        uint128 strikeE6; // USDC per HYPE, 6 decimals
        uint128 cap; // max yes+no in wei, 0 = no cap; fixed at creation
        uint128 yesPool;
        uint128 noPool;
        uint128 feeAmount; // set on resolve
        uint128 paidOut; // payouts + refunds + fee sent so far
        uint128 settlePriceE6; // median reading, set on resolve
    }

    struct Reading {
        uint128 priceE6;
        uint64 at; // 0 = no reading yet
        address reader;
    }

    mapping(uint256 => Market) internal _markets;
    mapping(uint256 => Reading[3]) internal _readings;
    mapping(uint256 => mapping(address => uint128)) public yesStakeOf;
    mapping(uint256 => mapping(address => uint128)) public noStakeOf;
    mapping(uint256 => mapping(address => bool)) public claimed;

    uint256 public marketCount;
    /// @notice HYPE this contract owes in total: every stake ever made minus everything paid out.
    uint256 public totalHeld;

    uint256 private _lock = 1;

    // ----------------------------------------------------------------------------------------------- events

    event MarketCreated(
        uint256 indexed id,
        address indexed creator,
        uint128 strikeE6,
        uint64 lockTime,
        uint64 resolveTime,
        uint16 feeBps,
        uint128 cap
    );
    event Staked(uint256 indexed id, address indexed staker, uint8 side, uint128 amount, uint128 yesPool, uint128 noPool);
    event PriceRead(uint256 indexed id, uint8 slot, address indexed reader, uint128 priceE6, uint160 sqrtPriceX96);
    event Resolved(uint256 indexed id, uint8 outcome, uint128 medianE6, uint128 yesPool, uint128 noPool, uint128 fee);
    event Voided(uint256 indexed id, uint8 reason, uint128 yesPool, uint128 noPool);
    event Claimed(uint256 indexed id, address indexed account, uint128 amount, bool refund);
    event FeeClaimed(uint256 indexed id, address indexed creator, uint128 amount);

    // ----------------------------------------------------------------------------------------------- errors

    error BadTimes();
    error BadFee();
    error BadStrike();
    error BadSide();
    error NoMarket();
    error NotOpen();
    error StakingClosed();
    error StakeTooSmall();
    error OverCap();
    error NotReadingTime();
    error SlotTaken();
    error OnlyWallets();
    error OneSided();
    error NoPrice();
    error NotReady();
    error NothingToClaim();
    error NotCreator();
    error SendFailed();
    error Reentrant();

    modifier nonReentrant() {
        if (_lock != 1) revert Reentrant();
        _lock = 2;
        _;
        _lock = 1;
    }

    constructor(address poolManager_, bytes32 poolId_) {
        require(poolManager_.code.length > 0, "pm");
        poolManager = poolManager_;
        poolId = poolId_;
        poolStateSlot = keccak256(abi.encode(poolId_, uint256(6)));
        // the pool must exist (initialised: sqrtPrice != 0) at deployment
        require(_sqrtPrice() != 0, "pool");
    }

    // ----------------------------------------------------------------------------------------------- create

    /// @notice Open a market. The question is fixed by its numbers: YES if the median reading >= strikeE6.
    /// @param strikeE6    USDC per HYPE, 6 decimals (e.g. 64_000000 = 64 USDC)
    /// @param lockTime    staking closes at this unix time
    /// @param resolveTime first reading slot opens at this unix time (>= lockTime)
    /// @param feeBps      creator fee on the whole pool, taken only if the market resolves (<= 500)
    /// @param cap         maximum total stakes in wei (0 = no cap)
    function createMarket(uint128 strikeE6, uint64 lockTime, uint64 resolveTime, uint16 feeBps, uint128 cap)
        external
        returns (uint256 id)
    {
        if (strikeE6 == 0 || strikeE6 > MAX_STRIKE_E6) revert BadStrike();
        if (feeBps > MAX_FEE_BPS) revert BadFee();
        if (
            lockTime < block.timestamp + MIN_LOCK_LEAD || lockTime > block.timestamp + MAX_LOCK_LEAD
                || resolveTime < lockTime || resolveTime > lockTime + MAX_RESOLVE_GAP
        ) revert BadTimes();
        if (cap != 0 && cap < 2 * MIN_STAKE) revert OverCap();

        id = ++marketCount;
        Market storage m = _markets[id];
        m.creator = msg.sender;
        m.feeBps = feeBps;
        m.lockTime = lockTime;
        m.resolveTime = resolveTime;
        m.strikeE6 = strikeE6;
        m.cap = cap;
        emit MarketCreated(id, msg.sender, strikeE6, lockTime, resolveTime, feeBps, cap);
    }

    // ----------------------------------------------------------------------------------------------- stake

    /// @notice Stake the HYPE sent with this call on YES (1) or NO (2). Stakes are final: there is no unstake.
    function stake(uint256 id, uint8 side) external payable nonReentrant {
        Market storage m = _market(id);
        if (m.state != STATE_OPEN) revert NotOpen();
        if (block.timestamp >= m.lockTime) revert StakingClosed();
        if (side != SIDE_YES && side != SIDE_NO) revert BadSide();
        if (msg.value < MIN_STAKE) revert StakeTooSmall();
        uint256 total = uint256(m.yesPool) + m.noPool + msg.value;
        if (m.cap != 0 && total > m.cap) revert OverCap();
        require(total <= type(uint128).max, "size");
        uint128 amt = uint128(msg.value);
        if (side == SIDE_YES) {
            m.yesPool += amt;
            yesStakeOf[id][msg.sender] += amt;
        } else {
            m.noPool += amt;
            noStakeOf[id][msg.sender] += amt;
        }
        totalHeld += msg.value;
        emit Staked(id, msg.sender, side, amt, m.yesPool, m.noPool);
    }

    // ----------------------------------------------------------------------------------------------- readings

    /// @notice Record the pool price for the reading slot that is open now. One reading per slot, first come.
    ///         Only plain wallets may read (msg.sender == tx.origin and no code), so a contract cannot move the pool,
    ///         read and move it back inside one transaction.
    function recordPrice(uint256 id) external returns (uint128 priceE6) {
        Market storage m = _market(id);
        if (m.state != STATE_OPEN) revert NotOpen();
        if (msg.sender != tx.origin || msg.sender.code.length != 0) revert OnlyWallets();
        if (m.yesPool == 0 || m.noPool == 0) revert OneSided();
        if (block.timestamp < m.resolveTime) revert NotReadingTime();
        uint256 k = (block.timestamp - m.resolveTime) / READ_SLOT;
        if (k >= READS) revert NotReadingTime();
        Reading storage r = _readings[id][k];
        if (r.at != 0) revert SlotTaken();
        uint160 sq = _sqrtPrice();
        if (sq == 0) revert NoPrice();
        priceE6 = uint128(OddvaPayoutMath.priceE6FromSqrt(sq));
        r.priceE6 = priceE6;
        r.at = uint64(block.timestamp);
        r.reader = msg.sender;
        emit PriceRead(id, uint8(k), msg.sender, priceE6, sq);
    }

    // ----------------------------------------------------------------------------------------------- settle

    /// @notice Close a market: void if one side is empty after lock or a reading slot was missed; otherwise resolve on
    ///         the median of the three readings. Anyone may call.
    function settle(uint256 id) external {
        Market storage m = _market(id);
        if (m.state != STATE_OPEN) revert NotOpen();
        if (block.timestamp < m.lockTime) revert NotReady();
        if (m.yesPool == 0 || m.noPool == 0) {
            _void(id, m, VOID_ONE_SIDED);
            return;
        }
        Reading[3] storage rs = _readings[id];
        bool complete = rs[0].at != 0 && rs[1].at != 0 && rs[2].at != 0;
        if (complete) {
            uint256 med = OddvaPayoutMath.median3(rs[0].priceE6, rs[1].priceE6, rs[2].priceE6);
            uint8 outcome = med >= m.strikeE6 ? SIDE_YES : SIDE_NO;
            uint256 total = uint256(m.yesPool) + m.noPool;
            uint128 fee = uint128(total.feeOf(m.feeBps));
            m.state = STATE_RESOLVED;
            m.outcome = outcome;
            m.settlePriceE6 = uint128(med);
            m.feeAmount = fee;
            emit Resolved(id, outcome, uint128(med), m.yesPool, m.noPool, fee);
            return;
        }
        // a slot whose window has passed without a reading voids the market
        for (uint256 k = 0; k < READS; k++) {
            uint256 slotEnd = uint256(m.resolveTime) + uint256(READ_SLOT) * (k + 1);
            if (rs[k].at == 0 && block.timestamp >= slotEnd) {
                _void(id, m, VOID_MISSED_READING);
                return;
            }
        }
        // still inside the reading window with slots to fill
        revert NotReady();
    }

    function _void(uint256 id, Market storage m, uint8 reason) internal {
        m.state = STATE_VOID;
        m.voidReason = reason;
        emit Voided(id, reason, m.yesPool, m.noPool);
    }

    // ----------------------------------------------------------------------------------------------- claims

    /// @notice Take your payout (resolved market, winning side) or your full refund (void market). Once per account.
    function claim(uint256 id) external nonReentrant returns (uint128 amount) {
        Market storage m = _market(id);
        if (claimed[id][msg.sender]) revert NothingToClaim();
        bool refund;
        (amount, refund) = _claimable(id, m, msg.sender);
        if (amount == 0) revert NothingToClaim();
        claimed[id][msg.sender] = true;
        m.paidOut += amount;
        totalHeld -= amount;
        emit Claimed(id, msg.sender, amount, refund);
        _send(msg.sender, amount);
    }

    /// @notice The creator takes the fee of a resolved market. Void markets have no fee.
    function claimFee(uint256 id) external nonReentrant returns (uint128 fee) {
        Market storage m = _market(id);
        if (msg.sender != m.creator) revert NotCreator();
        if (m.state != STATE_RESOLVED || m.feeClaimed || m.feeAmount == 0) revert NothingToClaim();
        fee = m.feeAmount;
        m.feeClaimed = true;
        m.paidOut += fee;
        totalHeld -= fee;
        emit FeeClaimed(id, msg.sender, fee);
        _send(msg.sender, fee);
    }

    function _claimable(uint256 id, Market storage m, address who) internal view returns (uint128 amount, bool refund) {
        if (claimed[id][who]) return (0, false);
        if (m.state == STATE_VOID) {
            return (yesStakeOf[id][who] + noStakeOf[id][who], true);
        }
        if (m.state == STATE_RESOLVED) {
            uint256 s;
            uint256 win;
            uint256 lose;
            if (m.outcome == SIDE_YES) (s, win, lose) = (yesStakeOf[id][who], m.yesPool, m.noPool);
            else (s, win, lose) = (noStakeOf[id][who], m.noPool, m.yesPool);
            if (s == 0) return (0, false);
            return (uint128(OddvaPayoutMath.payoutOf(s, win, lose, m.feeBps)), false);
        }
        return (0, false);
    }

    function _send(address to, uint256 amount) internal {
        (bool ok,) = to.call{value: amount}("");
        if (!ok) revert SendFailed();
    }

    // ----------------------------------------------------------------------------------------------- views

    function getMarket(uint256 id) external view returns (Market memory) {
        if (id == 0 || id > marketCount) revert NoMarket();
        return _markets[id];
    }

    function getReadings(uint256 id) external view returns (Reading[3] memory) {
        if (id == 0 || id > marketCount) revert NoMarket();
        return _readings[id];
    }

    /// @notice 0 staking, 1 locked (waiting for resolveTime), 2 reading, 3 settle-ready (or must void), 4 resolved, 5 void.
    function phase(uint256 id) external view returns (uint8) {
        Market storage m = _markets[id];
        if (id == 0 || id > marketCount) revert NoMarket();
        if (m.state == STATE_RESOLVED) return 4;
        if (m.state == STATE_VOID) return 5;
        if (block.timestamp < m.lockTime) return 0;
        if (m.yesPool == 0 || m.noPool == 0) return 3;
        if (block.timestamp < m.resolveTime) return 1;
        Reading[3] storage rs = _readings[id];
        if (rs[0].at != 0 && rs[1].at != 0 && rs[2].at != 0) return 3;
        for (uint256 k = 0; k < READS; k++) {
            if (rs[k].at == 0 && block.timestamp >= uint256(m.resolveTime) + uint256(READ_SLOT) * (k + 1)) return 3;
        }
        return 2;
    }

    /// @notice What `who` can claim now and whether it is a refund.
    function claimableOf(uint256 id, address who) external view returns (uint128 amount, bool refund) {
        Market storage m = _market(id);
        return _claimable(id, m, who);
    }

    /// @notice Preview a stake against the market's live pools (see OddvaPayoutMath.preview).
    function previewStake(uint256 id, uint8 side, uint256 amount, uint256 addYes, uint256 addNo)
        external
        view
        returns (uint256 ifRight, uint256 ifWrong, uint256 ifVoid, bool voidsIfLockedNow)
    {
        Market storage m = _market(id);
        return OddvaPayoutMath.preview(m.yesPool, m.noPool, m.feeBps, side, amount, addYes, addNo);
    }

    /// @notice The same preview on any numbers (used by the site's one-market calculator).
    function quote(uint256 yesPool, uint256 noPool, uint16 feeBps, uint8 side, uint256 amount, uint256 addYes, uint256 addNo)
        external
        pure
        returns (uint256 ifRight, uint256 ifWrong, uint256 ifVoid, bool voidsIfLockedNow)
    {
        return OddvaPayoutMath.preview(yesPool, noPool, feeBps, side, amount, addYes, addNo);
    }

    /// @notice The pool price right now (USDC per HYPE, 6 decimals) and the raw sqrtPriceX96.
    function currentPrice() external view returns (uint128 priceE6, uint160 sqrtPriceX96) {
        sqrtPriceX96 = _sqrtPrice();
        priceE6 = uint128(OddvaPayoutMath.priceE6FromSqrt(sqrtPriceX96));
    }

    /// @notice Contract balance next to what it owes (stakes not yet paid out, fees not yet claimed, rounding dust).
    function heldVsOwed() external view returns (uint256 balance, uint256 owed) {
        return (address(this).balance, totalHeld);
    }

    function _market(uint256 id) internal view returns (Market storage m) {
        if (id == 0 || id > marketCount) revert NoMarket();
        m = _markets[id];
    }

    function _sqrtPrice() internal view returns (uint160) {
        bytes32 w = IOddvaPoolReader(poolManager).extsload(poolStateSlot);
        return uint160(uint256(w));
    }

    /// @dev Plain HYPE sent without stake() is refused so it never mixes with stakes.
    receive() external payable {
        revert BadSide();
    }
}
