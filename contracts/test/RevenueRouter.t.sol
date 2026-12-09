// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import {BaseTest, RevenueRouter} from "./BaseTest.sol";

contract RevenueRouterTest is BaseTest {
    function test_pay_rejectsInvalidQuotes() public {
        (RevenueRouter.Quote memory q, bytes memory sig) = quote(1e6);
        q.amount++;
        vm.expectRevert(RevenueRouter.BadQuoteSignature.selector);
        router.pay(q, sig);
        q.amount = 0;
        vm.expectRevert(RevenueRouter.ZeroAmount.selector);
        router.pay(q, sig);
        q.amount = type(uint128).max;
        q.amount++;
        vm.expectRevert(RevenueRouter.AmountTooLarge.selector);
        router.pay(q, sig);
        q.amount = 1e6;
        vm.warp(q.expiresAt + 1);
        vm.expectRevert(RevenueRouter.QuoteExpired.selector);
        router.pay(q, sig);
    }

    function test_pay_consumesOrderOnce() public {
        (RevenueRouter.Quote memory q, bytes memory sig) = quote(1e6);
        vm.prank(buyer);
        router.pay(q, sig);
        vm.expectRevert(RevenueRouter.AlreadyPaid.selector);
        router.pay(q, sig);
    }

    function test_register_checksIdentityAndPayout() public {
        vm.expectRevert(RevenueRouter.AlreadyRegistered.selector);
        vm.prank(merchant);
        router.registerMerchant(buyer, buyer);
        vm.expectRevert(RevenueRouter.ZeroAddress.selector);
        router.registerMerchant(buyer, address(0));
        vm.expectRevert(RevenueRouter.InvalidPayout.selector);
        router.registerMerchant(address(router), buyer);
        vm.expectRevert(RevenueRouter.NotRegistered.selector);
        router.setPayout(buyer);
        vm.expectRevert(RevenueRouter.NotRegistered.selector);
        router.setQuoteSigner(buyer);
        vm.startPrank(merchant);
        vm.expectRevert(RevenueRouter.ZeroAddress.selector);
        router.setQuoteSigner(address(0));
        vm.expectRevert(RevenueRouter.InvalidPayout.selector);
        router.setPayout(address(router));
        vm.stopPrank();
    }

    function test_pay_signerRotationInvalidatesPendingQuote() public {
        (RevenueRouter.Quote memory q, bytes memory sig) = quote(1e6);
        vm.prank(merchant);
        router.setQuoteSigner(buyer);
        vm.expectRevert(RevenueRouter.BadQuoteSignature.selector);
        router.pay(q, sig);
    }

    function test_window_rejectsUnboundedReads() public {
        vm.expectRevert(RevenueRouter.InvalidWindow.selector);
        router.bucketsOf(merchant, 37);
        vm.expectRevert(RevenueRouter.InvalidWindow.selector);
        new RevenueRouter(asset, vault, 1, 61);
    }

    function testFuzz_split_conservesGross(uint128 raw) public {
        uint256 gross = bound(raw, 1, 100e6);
        accept();
        uint256 m = asset.balanceOf(merchant);
        uint256 v = asset.balanceOf(address(vault));
        sale(gross);
        assertEq(asset.balanceOf(merchant) - m + asset.balanceOf(address(vault)) - v, gross);
        assertEq(asset.balanceOf(address(router)), 0);
    }
}
