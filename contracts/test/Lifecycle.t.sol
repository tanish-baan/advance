// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import {BaseTest, RevenueRouter, AdvanceVault} from "./BaseTest.sol";

contract LifecycleTest is BaseTest {
    function test_accept_splitAndClear() public {
        accept();
        vm.expectRevert(RevenueRouter.PayoutLocked.selector);
        vm.prank(merchant);
        router.setPayout(buyer);
        vault.pause();
        gasless(4e6);
        assertEq(vault.outstanding(merchant), 4500001);
        sale(20e6);
        assertFalse(vault.hasOpenLien(merchant));
        assertEq(vault.totalFeesEarned(), 500001);
        uint256 balance = asset.balanceOf(merchant);
        sale(1e6);
        assertEq(asset.balanceOf(merchant), balance + 1e6);
        assertEq(vault.liquidity(), 20500001);
        assertEq(asset.balanceOf(address(router)), 0);
    }

    function testFuzz_repay_cumulativeAccounting(uint128 first) public {
        accept();
        uint256 amount = bound(first, 1, 5500000);
        vm.startPrank(buyer);
        asset.approve(address(vault), type(uint256).max);
        vault.repay(merchant, amount);
        vm.expectRevert(AdvanceVault.NotMature.selector);
        vault.markDefault(merchant);
        vm.warp(block.timestamp + 1 days + 1);
        vault.markDefault(merchant);
        assertEq(vault.outstandingPrincipal(), 0);
        assertGt(vault.defaultedPrincipal(), 0);
        vault.repay(merchant, type(uint256).max);
        vm.stopPrank();
        assertEq(vault.defaultedPrincipal(), 0);
        assertEq(vault.liquidity(), asset.balanceOf(address(vault)));
        assertEq(vault.totalFeesEarned(), 500001);
        assertTrue(vault.hasDefaulted(merchant));
    }

    function testFuzz_accept_enforcesVolume(uint128 excess) public {
        AdvanceVault.Offer memory o = offer();
        o.principal = uint128(bound(excess, 5000001, type(uint128).max));
        reject(o, AdvanceVault.ExceedsVolumeCap.selector);
    }

    function reject(AdvanceVault.Offer memory o, bytes4 reason) private {
        bytes memory sig = signature(riskKey, vault.hashOffer(o));
        vm.expectRevert(reason);
        vm.prank(merchant);
        vault.accept(o, sig);
    }

    function test_accept_policyBounds() public {
        AdvanceVault.Offer memory o = offer();
        o.fee = 600001;
        reject(o, AdvanceVault.ExceedsFeeCap.selector);
        o = offer();
        o.splitBps = 999;
        reject(o, AdvanceVault.InvalidSplit.selector);
        o = offer();
        o.termSeconds = 0;
        reject(o, AdvanceVault.InvalidTerm.selector);
        o = offer();
        vault.cancelOffer(o.nonce);
        reject(o, AdvanceVault.NonceUsed.selector);
    }

    function test_credit_excludesSelfAndExpires() public {
        (RevenueRouter.Quote memory q, bytes memory sig) = quote(1e6);
        vm.startPrank(merchant);
        asset.approve(address(router), 1e6);
        router.pay(q, sig);
        vm.stopPrank();
        (uint256 volume, uint256 count) = router.trailingVolume(merchant);
        assertEq(volume, 10e6);
        assertEq(count, 1);
        assertEq(router.uniquePayersOf(merchant), 1);
        vm.warp(block.timestamp + 6 hours);
        (volume, count) = router.trailingVolume(merchant);
        assertEq(volume, 0);
        assertEq(count, 0);
    }
}
