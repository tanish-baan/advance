// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IRevenueRouter {
    struct Merchant {
        address payout;
        address quoteSigner;
        uint64 registeredAt;
    }
    function merchantOf(address merchant) external view returns (Merchant memory);
    function uniquePayersOf(address merchant) external view returns (uint256);
    function trailingVolume(address merchant) external view returns (uint256 volume, uint256 count);
}
