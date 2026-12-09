// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import {BaseTest, IERC20} from "../BaseTest.sol";

contract AdvanceForkTest is BaseTest {
    function testAsset() internal pure override returns (IERC20) {
        return IERC20(0x456569838f1d43009A91ebA4263147Afd7233483);
    }

    function test_realTusd8_gaslessSplit() public {
        accept();
        gasless(4e6);
        assertEq(asset.balanceOf(address(vault)), 16e6);
        assertEq(asset.balanceOf(merchant), 18e6);
        assertEq(vault.outstanding(merchant), 4500001);
    }
}
