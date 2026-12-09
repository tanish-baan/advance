// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import {BaseTest, AdvanceVault, RevenueRouter, IERC20} from "../BaseTest.sol";
import {Test} from "forge-std/Test.sol";

contract AdvanceHandler is Test {
    AdvanceVault immutable vault;
    RevenueRouter immutable router;
    IERC20 immutable asset;
    address immutable merchant;
    address immutable buyer;
    uint256 immutable quoteKey;
    uint256 immutable riskKey;
    uint256 nonce;
    uint256 public collected;

    constructor(AdvanceVault v, RevenueRouter r, IERC20 t, address m, address b, uint256 q, uint256 k) {
        vault = v;
        router = r;
        asset = t;
        merchant = m;
        buyer = b;
        quoteKey = q;
        riskKey = k;
        vm.prank(b);
        t.approve(address(v), type(uint256).max);
    }

    function sign(uint256 key, bytes32 hash) private pure returns (bytes memory) {
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(key, hash);
        return abi.encodePacked(r, s, v);
    }

    function pay(uint96 raw) external {
        uint256 balance = asset.balanceOf(buyer);
        if (balance == 0) return;
        uint256 gross = bound(raw, 1, balance);
        uint256 before = vault.outstanding(merchant);
        RevenueRouter.Quote memory q =
            RevenueRouter.Quote(
            merchant, keccak256(abi.encode(++nonce)), gross, uint64(block.timestamp + 900)
        );
        bytes memory sig = sign(quoteKey, router.hashQuote(q));
        vm.prank(buyer);
        router.pay(q, sig);
        collected += before - vault.outstanding(merchant);
    }

    function accept(uint96 raw) external {
        uint256 cap = vault.quoteMax(merchant);
        if (cap == 0) return;
        uint128 principal = uint128(bound(raw, 1, cap));
        AdvanceVault.Offer memory o =
            AdvanceVault.Offer(
            merchant, principal, principal / 10, 2500, 3600, uint64(block.timestamp + 900), ++nonce
        );
        bytes memory sig = sign(riskKey, vault.hashOffer(o));
        vm.prank(merchant);
        vault.accept(o, sig);
    }

    function repay(uint96 raw) external {
        uint256 cap = vault.outstanding(merchant);
        uint256 balance = asset.balanceOf(buyer);
        if (balance < cap) cap = balance;
        if (cap == 0) return;
        uint256 amount = bound(raw, 1, cap);
        vm.prank(buyer);
        vault.repay(merchant, amount);
        collected += amount;
    }

    function advanceTime(uint16 seconds_) external {
        vm.warp(block.timestamp + seconds_);
    }

    function markDefault() external {
        (,,,, uint64 maturity,, AdvanceVault.LienStatus status) = vault.lienOf(merchant);
        if (status == AdvanceVault.LienStatus.Active && block.timestamp > maturity) vault.markDefault(
            merchant
        );
    }
}

contract AdvanceInvariants is BaseTest {
    AdvanceHandler handler;

    function setUp() public override {
        super.setUp();
        handler = new AdvanceHandler(vault, router, asset, merchant, buyer, quoteKey, riskKey);
        targetContract(address(handler));
    }

    function invariant_liquidityAndDebtReconcile() public view {
        assertEq(asset.balanceOf(address(router)), 0);
        assertGe(asset.balanceOf(address(vault)), vault.liquidity());
        assertEq(20e6 + handler.collected() - vault.totalAdvanced(), vault.liquidity());
        (uint128 principal, uint128 fee, uint128 repaid,,,, AdvanceVault.LienStatus status) =
            vault.lienOf(merchant);
        uint256 debt = uint256(principal) + fee;
        assertLe(repaid, debt);
        uint256 remaining = debt == 0 ? 0 : principal - uint256(repaid) * principal / debt;
        assertEq(vault.outstandingPrincipal(), status == AdvanceVault.LienStatus.Active ? remaining : 0);
        assertEq(vault.defaultedPrincipal(), status == AdvanceVault.LienStatus.Defaulted ? remaining : 0);
    }
}
