// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import {Script, console} from "forge-std/Script.sol";
import {AdvanceVault, IERC20} from "../src/AdvanceVault.sol";
import {RevenueRouter} from "../src/RevenueRouter.sol";
import {MockUSD8} from "../src/mocks/MockUSD8.sol";
import {SafeCast} from "@openzeppelin/contracts/utils/math/SafeCast.sol";

contract DeployAdvance is Script {
    using SafeCast for uint256;

    function run() external returns (AdvanceVault vault, RevenueRouter router) {
        require(
            block.chainid == 31337 || block.chainid == 440050 || block.chainid == 44005, "unsupported chain"
        );
        address signer = vm.envAddress("UNDERWRITER_ADDRESS");
        AdvanceVault.Policy memory p = AdvanceVault.Policy(
            vm.envOr("MAX_ADVANCE_BPS", uint256(5000)).toUint16(),
            vm.envOr("MAX_FEE_BPS", uint256(1200)).toUint16(),
            vm.envOr("MIN_SPLIT_BPS", uint256(1000)).toUint16(),
            vm.envOr("MAX_SPLIT_BPS", uint256(3000)).toUint16(),
            vm.envOr("MAX_TERM_SECONDS", uint256(2 days)).toUint32(),
            vm.envOr("MIN_UNIQUE_PAYERS", uint256(3)).toUint32(),
            vm.envOr("MAX_PRINCIPAL", uint256(5e6)).toUint128()
        );
        vm.startBroadcast();
        (, address owner,) = vm.readCallers();
        IERC20 token = IERC20(0x456569838f1d43009A91ebA4263147Afd7233483);
        if (block.chainid == 31337) {
            MockUSD8 mock = new MockUSD8();
            mock.mint(owner, 1000e6);
            token = mock;
        }
        require(address(token).code.length > 0, "token missing");
        vault = new AdvanceVault(token, owner);
        router = new RevenueRouter(
            token, vault, vm.envOr("BUCKET_SECONDS", uint256(600)), vm.envOr("WINDOW_BUCKETS", uint256(36))
        );
        vault.bindRouter(router);
        vault.setPolicy(p);
        vault.setUnderwriter(signer);
        vm.stopBroadcast();
        console.log("AdvanceVault", address(vault));
        console.log("RevenueRouter", address(router));
    }
}
