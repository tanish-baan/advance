// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20, SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {IERC3009} from "./interfaces/IERC3009.sol";
import {IAdvanceVault} from "./interfaces/IAdvanceVault.sol";
import {IRevenueRouter} from "./interfaces/IRevenueRouter.sol";

contract RevenueRouter is IRevenueRouter, EIP712, ReentrancyGuard {
    using SafeERC20 for IERC20;

    struct Quote {
        address merchant;
        bytes32 orderId;
        uint256 amount;
        uint64 expiresAt;
    }

    struct Authorization {
        address from;
        uint256 validAfter;
        uint256 validBefore;
        uint8 v;
        bytes32 r;
        bytes32 s;
    }

    struct Bucket {
        uint128 volume;
        uint64 count;
    }

    struct Payment {
        address payer;
        uint64 paidAt;
        uint128 amount;
        uint128 toLender;
    }

    bytes32 private constant QUOTE_TYPEHASH =
        keccak256("Quote(address merchant,bytes32 orderId,uint256 amount,uint64 expiresAt)");
    IERC20 public immutable token;
    IAdvanceVault public immutable vault;
    uint256 public immutable bucketSeconds;
    uint256 public immutable windowBuckets;
    mapping(address => Merchant) private merchants;
    mapping(address => mapping(bytes32 => Payment)) public paymentOf;
    mapping(address => mapping(uint256 => Bucket)) private buckets;
    mapping(address => mapping(address => bool)) public seenPayer;
    mapping(address => uint256) public uniquePayersOf;

    /// @notice A merchant registered its initial payout and quote signer.
    event MerchantRegistered(address indexed merchant, address payout, address quoteSigner);
    /// @notice The merchant selected a new payout address.
    event PayoutChanged(address indexed merchant, address payout);
    /// @notice The merchant selected a new signer for checkout quotes.
    event QuoteSignerChanged(address indexed merchant, address signer);
    /// @notice A settled order records its gross amount and the portion routed to the lender.
    event Paid(
        address indexed merchant,
        bytes32 indexed orderId,
        address indexed payer,
        uint256 amount,
        uint256 toLender
    );
    error AlreadyRegistered();
    error NotRegistered();
    error ZeroAddress();
    error InvalidWindow();
    error PayoutLocked();
    error InvalidPayout();
    error ZeroAmount();
    error AmountTooLarge();
    error QuoteExpired();
    error BadQuoteSignature();
    error AlreadyPaid();

    constructor(IERC20 asset, IAdvanceVault lender, uint256 secondsPerBucket, uint256 window)
        EIP712("RevenueRouter", "1")
    {
        if (address(asset) == address(0) || address(lender) == address(0)) revert ZeroAddress();
        if (secondsPerBucket == 0 || window == 0 || window > 60) revert InvalidWindow();
        token = asset;
        vault = lender;
        bucketSeconds = secondsPerBucket;
        windowBuckets = window;
    }

    /// @notice Register the caller once with its payout address and quote signer.
    function registerMerchant(address payout, address signer) external {
        if (merchants[msg.sender].payout != address(0)) revert AlreadyRegistered();
        if (payout == address(0) || signer == address(0)) revert ZeroAddress();
        if (payout == address(this)) revert InvalidPayout();
        merchants[msg.sender] = Merchant(payout, signer, uint64(block.timestamp));
        emit MerchantRegistered(msg.sender, payout, signer);
    }

    /// @notice Change the caller's payout when it has no open lien.
    function setPayout(address payout) external {
        if (merchants[msg.sender].payout == address(0)) revert NotRegistered();
        if (payout == address(0)) revert ZeroAddress();
        if (payout == address(this)) revert InvalidPayout();
        if (vault.hasOpenLien(msg.sender)) revert PayoutLocked();
        merchants[msg.sender].payout = payout;
        emit PayoutChanged(msg.sender, payout);
    }

    /// @notice Change the signer whose quotes this merchant accepts.
    function setQuoteSigner(address signer) external {
        if (merchants[msg.sender].payout == address(0)) revert NotRegistered();
        if (signer == address(0)) revert ZeroAddress();
        merchants[msg.sender].quoteSigner = signer;
        emit QuoteSignerChanged(msg.sender, signer);
    }

    /// @notice Read the payout, signer and registration time for a merchant.
    function merchantOf(address merchant) external view returns (Merchant memory) {
        return merchants[merchant];
    }

    /// @notice Read the address that must sign quotes for this merchant.
    function quoteSignerOf(address merchant) external view returns (address) {
        return merchants[merchant].quoteSigner;
    }

    /// @notice Return the EIP-712 digest for a price quote on this router and chain.
    function hashQuote(Quote calldata q) public view returns (bytes32) {
        return _hashTypedDataV4(keccak256(abi.encode(QUOTE_TYPEHASH, q)));
    }

    /// @notice Bind a buyer authorization to this router, merchant and order.
    function authorizationNonce(address merchant, bytes32 orderId) public view returns (bytes32) {
        return keccak256(abi.encode(address(this), merchant, orderId));
    }

    /// @notice Check whether this merchant has already settled the order.
    function isPaid(address merchant, bytes32 orderId) public view returns (bool) {
        return paymentOf[merchant][orderId].payer != address(0);
    }

    /// @notice Return the current absolute time bucket, rounding down.
    function currentBucket() public view returns (uint256) {
        return block.timestamp / bucketSeconds;
    }

    /// @notice Returns the last n buckets in chronological order, including the current bucket.
    function bucketsOf(address merchant, uint256 n) public view returns (Bucket[] memory result) {
        if (n > windowBuckets) revert InvalidWindow();
        result = new Bucket[](n);
        uint256 latest = currentBucket();
        for (uint256 i = 0; i < n && i <= latest; ++i) {
            result[n - 1 - i] = buckets[merchant][latest - i];
        }
    }

    /// @notice Sum qualifying volume and payment count in the configured window.
    function trailingVolume(address merchant) external view returns (uint256 volume, uint256 count) {
        Bucket[] memory history = bucketsOf(merchant, windowBuckets);
        for (uint256 i = 0; i < history.length; ++i) {
            volume += history[i].volume;
            count += history[i].count;
        }
    }

    /// @notice Settle a signed quote with tokens previously approved by the buyer.
    function pay(Quote calldata q, bytes calldata sig) external nonReentrant {
        _record(q, sig, msg.sender);
        token.safeTransferFrom(msg.sender, address(this), q.amount);
        _settle(q, msg.sender);
    }

    /// @notice Settle a quote with a buyer-signed EIP-3009 receive authorization.
    function payWithAuthorization(Quote calldata q, bytes calldata sig, Authorization calldata a)
        external
        nonReentrant
    {
        _record(q, sig, a.from);
        IERC3009(address(token))
            .receiveWithAuthorization(
                a.from,
                address(this),
                q.amount,
                a.validAfter,
                a.validBefore,
                authorizationNonce(q.merchant, q.orderId),
                a.v,
                a.r,
                a.s
            );
        _settle(q, a.from);
    }

    function _record(Quote calldata q, bytes calldata sig, address payer) private {
        Merchant memory m = merchants[q.merchant];
        if (m.payout == address(0)) revert NotRegistered();
        if (q.amount == 0) revert ZeroAmount();
        if (q.amount > type(uint128).max) revert AmountTooLarge();
        if (block.timestamp > q.expiresAt) revert QuoteExpired();
        if (isPaid(q.merchant, q.orderId)) revert AlreadyPaid();
        (address signer, ECDSA.RecoverError err,) = ECDSA.tryRecover(hashQuote(q), sig);
        if (err != ECDSA.RecoverError.NoError || signer != m.quoteSigner) revert BadQuoteSignature();
        paymentOf[q.merchant][q.orderId] = Payment(payer, uint64(block.timestamp), uint128(q.amount), 0);
        if (payer != q.merchant && payer != m.payout) {
            Bucket storage b = buckets[q.merchant][currentBucket()];
            b.volume += uint128(q.amount);
            b.count++;
            if (!seenPayer[q.merchant][payer]) {
                seenPayer[q.merchant][payer] = true;
                uniquePayersOf[q.merchant]++;
            }
        }
    }

    function _settle(Quote calldata q, address payer) private {
        uint256 split = vault.collect(q.merchant, q.amount);
        paymentOf[q.merchant][q.orderId].toLender = uint128(split);
        if (split != 0) token.safeTransfer(address(vault), split);
        token.safeTransfer(merchants[q.merchant].payout, q.amount - split);
        emit Paid(q.merchant, q.orderId, payer, q.amount, split);
    }
}
