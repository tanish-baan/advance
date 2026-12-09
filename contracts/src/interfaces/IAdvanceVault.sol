// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IAdvanceVault {
    function collect(address merchant, uint256 gross) external returns (uint256);
    function hasOpenLien(address merchant) external view returns (bool);
}
