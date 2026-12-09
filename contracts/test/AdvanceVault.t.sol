// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import {BaseTest, AdvanceVault} from "./BaseTest.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";

contract AdvanceVaultTest is BaseTest {
    function reject(AdvanceVault.Offer memory o, address caller, bytes4 reason) private {
        bytes memory sig = signature(riskKey, vault.hashOffer(o));
        vm.expectRevert(reason);
        vm.prank(caller);
        vault.accept(o, sig);
    }

    function test_accept_validatesCallerAndSignature() public {
        AdvanceVault.Offer memory o = offer();
        reject(o, buyer, AdvanceVault.Unauthorized.selector);
        vm.expectRevert(AdvanceVault.InvalidSignature.selector);
        vm.prank(merchant);
        vault.accept(o, hex"00");
        o.merchant = buyer;
        reject(o, buyer, AdvanceVault.NotRegistered.selector);
        o = offer();
        vm.warp(o.expiresAt + 1);
        reject(o, merchant, AdvanceVault.OfferExpired.selector);
    }

    function test_accept_checksLiquidityAndPrincipal() public {
        AdvanceVault.Offer memory o = offer();
        o.principal = 0;
        reject(o, merchant, AdvanceVault.ZeroAmount.selector);
        o = offer();
        vault.setPolicy(AdvanceVault.Policy(5000, 1200, 1000, 3000, 2 days, 1, 1e6));
        reject(o, merchant, AdvanceVault.ExceedsPrincipalCap.selector);
        vault.setPolicy(AdvanceVault.Policy(5000, 1200, 1000, 3000, 2 days, 2, 5e6));
        reject(o, merchant, AdvanceVault.TooFewPayers.selector);
        vault.setPolicy(AdvanceVault.Policy(5000, 1200, 1000, 3000, 2 days, 1, 5e6));
        vault.withdraw(17e6, address(this));
        reject(o, merchant, AdvanceVault.InsufficientLiquidity.selector);
    }

    function test_accept_onlyOneLienAndPause() public {
        AdvanceVault.Offer memory o = offer();
        vault.pause();
        reject(o, merchant, Pausable.EnforcedPause.selector);
        vault.unpause();
        accept();
        reject(o, merchant, AdvanceVault.NonceUsed.selector);
        o.nonce++;
        reject(o, merchant, AdvanceVault.OpenLien.selector);
        vm.warp(block.timestamp + 2 days);
        vault.markDefault(merchant);
        asset.approve(address(vault), type(uint256).max);
        deal(address(asset), address(this), 10e6);
        vault.repay(merchant, type(uint256).max);
        o.expiresAt = uint64(block.timestamp + 900);
        reject(o, merchant, AdvanceVault.PreviousDefault.selector);
    }

    function test_admin_boundsAndRestrictedCalls() public {
        vm.expectRevert(AdvanceVault.RouterAlreadyBound.selector);
        vault.bindRouter(router);
        vm.expectRevert(AdvanceVault.InvalidPolicy.selector);
        vault.setPolicy(AdvanceVault.Policy(1000, 4000, 1, 2000, 10, 1, 1e6));
        vm.expectRevert(AdvanceVault.ZeroAddress.selector);
        vault.setUnderwriter(address(0));
        vm.expectRevert(AdvanceVault.ZeroAmount.selector);
        vault.fund(0);
        vm.expectRevert(AdvanceVault.ZeroAddress.selector);
        vault.withdraw(0, address(0));
        vm.expectRevert(AdvanceVault.InsufficientLiquidity.selector);
        vault.withdraw(21e6, buyer);
        vm.expectRevert(AdvanceVault.Unauthorized.selector);
        vault.collect(merchant, 1);
        vm.expectRevert(AdvanceVault.Unauthorized.selector);
        vm.prank(buyer);
        vault.cancelOffer(1);
        vm.expectRevert(AdvanceVault.NoOpenLien.selector);
        vault.repay(merchant, 1);
        vm.expectRevert(AdvanceVault.NoOpenLien.selector);
        vault.markDefault(merchant);
    }
}
