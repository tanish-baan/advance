// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20, SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {IRevenueRouter} from "./interfaces/IRevenueRouter.sol";
import {IAdvanceVault} from "./interfaces/IAdvanceVault.sol";

contract AdvanceVault is IAdvanceVault, EIP712, Ownable2Step, Pausable, ReentrancyGuard {
    using SafeERC20 for IERC20;
    uint256 public constant BPS = 10000;
    bytes32 private constant OFFER_TYPEHASH = keccak256(
        "Offer(address merchant,uint128 principal,uint128 fee,uint16 splitBps,uint32 termSeconds,uint64 expiresAt,uint256 nonce)"
    );
    enum LienStatus {
        None,
        Active,
        Repaid,
        Defaulted
    }

    struct Offer {
        address merchant;
        uint128 principal;
        uint128 fee;
        uint16 splitBps;
        uint32 termSeconds;
        uint64 expiresAt;
        uint256 nonce;
    }

    struct Policy {
        uint16 maxAdvanceBps;
        uint16 maxFeeBps;
        uint16 minSplitBps;
        uint16 maxSplitBps;
        uint32 maxTermSeconds;
        uint32 minUniquePayers;
        uint128 maxPrincipal;
    }

    struct Lien {
        uint128 principal;
        uint128 fee;
        uint128 repaid;
        uint64 startedAt;
        uint64 maturity;
        uint16 splitBps;
        LienStatus status;
    }

    IERC20 public immutable token;
    IRevenueRouter public router;
    address public underwriter;
    Policy public policy;
    uint256 public liquidity;
    uint256 public outstandingPrincipal;
    uint256 public defaultedPrincipal;
    uint256 public totalAdvanced;
    uint256 public totalFeesEarned;
    mapping(address => Lien) public lienOf;
    mapping(address => bool) public hasDefaulted;
    mapping(uint256 => bool) public nonceUsed;

    error ZeroAddress();
    error ZeroAmount();
    error RouterAlreadyBound();
    error InvalidPolicy();
    error Unauthorized();
    error InvalidSignature();
    error OfferExpired();
    error NonceUsed();
    error NotRegistered();
    error OpenLien();
    error PreviousDefault();
    error ExceedsVolumeCap();
    error ExceedsPrincipalCap();
    error ExceedsFeeCap();
    error InvalidSplit();
    error InvalidTerm();
    error TooFewPayers();
    error InsufficientLiquidity();
    error NoOpenLien();
    error NotMature();
    /// @notice The lender deposited capital available for new advances.
    event Funded(uint256 amount);
    /// @notice The lender withdrew idle capital.
    event Withdrawn(address indexed to, uint256 amount);
    /// @notice The owner changed the policy applied at acceptance.
    event PolicyUpdated(Policy policy);
    /// @notice New offers must be signed by this address.
    event UnderwriterUpdated(address indexed underwriter);
    /// @notice The vault permanently bound its authorized checkout.
    event RouterBound(address indexed router);
    /// @notice The nonce can no longer be used to accept an offer.
    event OfferCancelled(uint256 indexed nonce);
    /// @notice The merchant accepted an advance and principal was disbursed.
    event OfferAccepted(address indexed merchant, uint256 indexed nonce, uint256 principal, uint256 fee);
    /// @notice A collection was allocated between principal and fee.
    event Repayment(address indexed merchant, uint256 amount, uint256 principalPaid, uint256 feePaid);
    /// @notice The entire principal and fee have been collected.
    event LienRepaid(address indexed merchant);
    /// @notice Unpaid principal moved from active to defaulted exposure.
    event LienDefaulted(address indexed merchant, uint256 principalRemaining);

    constructor(IERC20 asset, address lender) Ownable(lender) EIP712("Advance", "1") {
        if (address(asset) == address(0)) revert ZeroAddress();
        token = asset;
    }

    /// @notice Permanently authorize the router that records revenue and collects repayments.
    function bindRouter(IRevenueRouter r) external onlyOwner {
        if (address(router) != address(0)) revert RouterAlreadyBound();
        if (address(r).code.length == 0) revert ZeroAddress();
        router = r;
        emit RouterBound(address(r));
    }

    /// @notice Rotate the address authorized to sign and cancel offers.
    function setUnderwriter(address signer) external onlyOwner {
        if (signer == address(0)) revert ZeroAddress();
        underwriter = signer;
        emit UnderwriterUpdated(signer);
    }

    /// @notice Set limits checked at acceptance, including for previously signed offers.
    function setPolicy(Policy calldata p) external onlyOwner {
        if (
            p.maxAdvanceBps > BPS || p.maxFeeBps > 3000 || p.minSplitBps == 0 || p.maxSplitBps > 5000
                || p.minSplitBps > p.maxSplitBps || p.maxTermSeconds == 0
        ) revert InvalidPolicy();
        policy = p;
        emit PolicyUpdated(p);
    }

    /// @notice Suspend acceptance of new advances.
    function pause() external onlyOwner {
        _pause();
    }

    /// @notice Resume acceptance under the current policy.
    function unpause() external onlyOwner {
        _unpause();
    }

    /// @notice Deposit approved tokens into available lending capital.
    function fund(uint256 amount) external onlyOwner nonReentrant {
        if (amount == 0) revert ZeroAmount();
        liquidity += amount;
        token.safeTransferFrom(msg.sender, address(this), amount);
        emit Funded(amount);
    }

    /// @notice Transfer up to the tracked idle capital to the chosen recipient.
    function withdraw(uint256 amount, address to) external onlyOwner nonReentrant {
        if (to == address(0)) revert ZeroAddress();
        if (amount > liquidity) revert InsufficientLiquidity();
        liquidity -= amount;
        token.safeTransfer(to, amount);
        emit Withdrawn(to, amount);
    }

    /// @notice Invalidate a nonce as owner or current underwriter.
    function cancelOffer(uint256 nonce) external {
        if (msg.sender != owner() && msg.sender != underwriter) revert Unauthorized();
        nonceUsed[nonce] = true;
        emit OfferCancelled(nonce);
    }

    /// @notice Return the EIP-712 digest bound to this chain and vault.
    function hashOffer(Offer calldata o) public view returns (bytes32) {
        return _hashTypedDataV4(keccak256(abi.encode(OFFER_TYPEHASH, o)));
    }

    /// @notice Return true for active and defaulted liens with unpaid debt.
    function hasOpenLien(address m) public view returns (bool) {
        LienStatus s = lienOf[m].status;
        return s == LienStatus.Active || s == LienStatus.Defaulted;
    }

    /// @notice Return principal plus fee less all repayments, in token base units.
    function outstanding(address m) public view returns (uint256) {
        Lien memory l = lienOf[m];
        return uint256(l.principal) + l.fee - l.repaid;
    }

    function _volumeCap(address m) private view returns (uint256) {
        (uint256 volume,) = router.trailingVolume(m);
        return volume * policy.maxAdvanceBps / BPS;
    }

    /// @notice Return the largest principal allowed by volume, policy and current liquidity.
    function quoteMax(address m) external view returns (uint256) {
        if (
            paused() || address(router) == address(0) || hasOpenLien(m) || hasDefaulted[m]
                || router.merchantOf(m).payout == address(0)
                || router.uniquePayersOf(m) < policy.minUniquePayers
        ) return 0;
        return Math.min(Math.min(_volumeCap(m), policy.maxPrincipal), liquidity);
    }

    /// @notice Accept a signed offer and transfer principal to the registered payout.
    function accept(Offer calldata o, bytes calldata sig) external whenNotPaused nonReentrant {
        (address signer, ECDSA.RecoverError err,) = ECDSA.tryRecover(hashOffer(o), sig);
        if (err != ECDSA.RecoverError.NoError || signer != underwriter) revert InvalidSignature();
        if (block.timestamp > o.expiresAt) revert OfferExpired();
        if (nonceUsed[o.nonce]) revert NonceUsed();
        if (o.merchant != msg.sender) revert Unauthorized();
        address payout = router.merchantOf(msg.sender).payout;
        if (payout == address(0)) revert NotRegistered();
        if (hasOpenLien(msg.sender)) revert OpenLien();
        if (hasDefaulted[msg.sender]) revert PreviousDefault();
        if (o.principal == 0) revert ZeroAmount();
        if (o.principal > _volumeCap(msg.sender)) revert ExceedsVolumeCap();
        if (o.principal > policy.maxPrincipal) revert ExceedsPrincipalCap();
        if (
            o.fee > uint256(o.principal) * policy.maxFeeBps / BPS
                || uint256(o.principal) + o.fee > type(uint128).max
        ) {
            revert ExceedsFeeCap();
        }
        if (o.splitBps < policy.minSplitBps || o.splitBps > policy.maxSplitBps) revert InvalidSplit();
        if (o.termSeconds == 0 || o.termSeconds > policy.maxTermSeconds) revert InvalidTerm();
        if (router.uniquePayersOf(msg.sender) < policy.minUniquePayers) revert TooFewPayers();
        if (o.principal > liquidity) revert InsufficientLiquidity();
        nonceUsed[o.nonce] = true;
        liquidity -= o.principal;
        outstandingPrincipal += o.principal;
        totalAdvanced += o.principal;
        lienOf[msg.sender] = Lien(
            o.principal,
            o.fee,
            0,
            uint64(block.timestamp),
            uint64(block.timestamp + o.termSeconds),
            o.splitBps,
            LienStatus.Active
        );
        token.safeTransfer(payout, o.principal);
        emit OfferAccepted(msg.sender, o.nonce, o.principal, o.fee);
    }

    /// @notice Book the router-funded share of a sale, rounding down and capping at debt.
    function collect(address m, uint256 gross) external returns (uint256 amount) {
        if (msg.sender != address(router)) revert Unauthorized();
        if (!hasOpenLien(m)) return 0;
        // Round the lender share down to the nearest token unit.
        amount = Math.min(Math.mulDiv(gross, lienOf[m].splitBps, BPS), outstanding(m));
        if (amount != 0) _apply(m, amount);
    }

    /// @notice Pull approved funds from the caller, capped at the outstanding debt.
    function repay(address m, uint256 amount) external nonReentrant {
        if (!hasOpenLien(m)) revert NoOpenLien();
        if (amount == 0) revert ZeroAmount();
        amount = Math.min(amount, outstanding(m));
        _apply(m, amount);
        token.safeTransferFrom(msg.sender, address(this), amount);
    }

    /// @notice Mark an overdue active lien while keeping future collections enabled.
    function markDefault(address m) external {
        Lien storage l = lienOf[m];
        if (l.status != LienStatus.Active) revert NoOpenLien();
        if (block.timestamp <= l.maturity) revert NotMature();
        uint256 debt = uint256(l.principal) + l.fee;
        uint256 remaining = l.principal - uint256(l.repaid) * l.principal / debt;
        outstandingPrincipal -= remaining;
        defaultedPrincipal += remaining;
        l.status = LienStatus.Defaulted;
        hasDefaulted[m] = true;
        emit LienDefaulted(m, remaining);
    }

    function _apply(address m, uint256 amount) private {
        Lien storage l = lienOf[m];
        uint256 beforePaid = l.repaid;
        uint256 debt = uint256(l.principal) + l.fee;
        l.repaid += uint128(amount);
        // Round cumulative principal down, so the last payment clears both balances exactly.
        uint256 principalPaid = uint256(l.repaid) * l.principal / debt - beforePaid * l.principal / debt;
        if (l.status == LienStatus.Defaulted) defaultedPrincipal -= principalPaid;
        else outstandingPrincipal -= principalPaid;
        liquidity += amount;
        totalFeesEarned += amount - principalPaid;
        emit Repayment(m, amount, principalPaid, amount - principalPaid);
        if (l.repaid == debt) {
            l.status = LienStatus.Repaid;
            emit LienRepaid(m);
        }
    }

    /// @notice Return idle liquidity, active principal, defaulted principal, lifetime advances and earned fees.
    function stats() external view returns (uint256, uint256, uint256, uint256, uint256) {
        return (liquidity, outstandingPrincipal, defaultedPrincipal, totalAdvanced, totalFeesEarned);
    }
}
