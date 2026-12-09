// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import {BaseTest, AdvanceVault, RevenueRouter} from "./BaseTest.sol";

contract TypedDataTest is BaseTest {
    function test_hashes_matchWalletVectors() public {
        vm.chainId(44005);
        address merchant_ = address(0x3000);
        vm.etch(address(0x1000), address(router).code);
        vm.etch(address(0x2000), address(vault).code);
        RevenueRouter.Quote memory q = RevenueRouter.Quote(
            merchant_, 0xabababababababababababababababababababababababababababababababab, 1000000, 2000000000
        );
        AdvanceVault.Offer memory o = AdvanceVault.Offer(
            merchant_, 5000000, 300000, 1000, 86400, 2000000000, 42
        );
        assertEq(
            RevenueRouter(address(0x1000)).hashQuote(q),
            0x33bd5cc8f282ff3d578f653dc52bf0d5699b42d406074564f91e116dd02a9f84
        );
        assertEq(
            AdvanceVault(address(0x2000)).hashOffer(o),
            0xbd13b136b2a8393a1a80d57ead14e20bcbb10cb3c9c283bea8a40f9f71f31c83
        );
    }
}
