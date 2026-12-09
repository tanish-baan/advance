// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import {Test} from "forge-std/Test.sol";
import {AdvanceVault} from "../src/AdvanceVault.sol";
import {RevenueRouter} from "../src/RevenueRouter.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {MockUSD8} from "../src/mocks/MockUSD8.sol";
import {Signing} from "./Signing.sol";

abstract contract BaseTest is Test {
    IERC20 asset;
    AdvanceVault vault;
    RevenueRouter router;
    address merchant;
    address buyer;
    uint256 buyerKey;
    uint256 quoteKey;
    uint256 riskKey;
    uint256 orderId;

    function testAsset() internal virtual returns (IERC20) {
        return new MockUSD8();
    }

    function setUp() public virtual {
        asset = testAsset();
        (buyer, buyerKey) = makeAddrAndKey("buyer");
        (, quoteKey) = makeAddrAndKey("quotes");
        (, riskKey) = makeAddrAndKey("underwriter");
        merchant = makeAddr("merchant");
        vault = new AdvanceVault(asset, address(this));
        router = new RevenueRouter(asset, vault, 600, 36);
        vault.bindRouter(router);
        vault.setUnderwriter(vm.addr(riskKey));
        vault.setPolicy(AdvanceVault.Policy(5000, 1200, 1000, 3000, 2 days, 1, 5e6));
        deal(address(asset), address(this), 20e6);
        asset.approve(address(vault), 20e6);
        vault.fund(20e6);
        address signer = vm.addr(quoteKey);
        vm.prank(merchant);
        router.registerMerchant(merchant, signer);
        deal(address(asset), buyer, 200e6);
        vm.prank(buyer);
        asset.approve(address(router), type(uint256).max);
        sale(10e6);
    }

    function signature(uint256 key, bytes32 digest) internal pure returns (bytes memory) {
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(key, digest);
        return abi.encodePacked(r, s, v);
    }

    function quote(uint256 gross) internal returns (RevenueRouter.Quote memory q, bytes memory sig) {
        q = RevenueRouter.Quote(merchant, bytes32(++orderId), gross, uint64(block.timestamp + 900));
        sig = signature(quoteKey, router.hashQuote(q));
    }

    function sale(uint256 gross) internal {
        (RevenueRouter.Quote memory q, bytes memory sig) = quote(gross);
        vm.prank(buyer);
        router.pay(q, sig);
    }

    function offer() internal view returns (AdvanceVault.Offer memory) {
        return AdvanceVault.Offer(merchant, 5e6, 500001, 2500, 1 days, uint64(block.timestamp + 900), 1);
    }

    function accept() internal {
        AdvanceVault.Offer memory o = offer();
        bytes memory sig = signature(riskKey, vault.hashOffer(o));
        vm.prank(merchant);
        vault.accept(o, sig);
    }

    function gasless(uint256 amount) internal {
        (RevenueRouter.Quote memory q, bytes memory sig) = quote(amount);
        Signing.Auth memory a = Signing.Auth(
            buyer,
            address(router),
            amount,
            0,
            block.timestamp + 900,
            router.authorizationNonce(merchant, q.orderId)
        );
        (uint8 v, bytes32 r, bytes32 s) =
            Signing.signReceive(vm, buyerKey, MockUSD8(address(asset)).DOMAIN_SEPARATOR(), a);
        router.payWithAuthorization(q, sig, RevenueRouter.Authorization(buyer, 0, a.validBefore, v, r, s));
    }
}
