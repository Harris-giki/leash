// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC20Permit} from "@openzeppelin/contracts/token/ERC20/extensions/ERC20Permit.sol";

/// @notice Test stablecoin for Fuji demos. Anyone can mint up to 1,000 tUSDC per call.
///         Production deployments point LeashVault at Circle's USDC instead.
contract TestUSDC is ERC20, ERC20Permit {
    uint256 public constant MAX_MINT = 1_000e6;

    error MintTooLarge();

    constructor() ERC20("Leash Test USDC", "tUSDC") ERC20Permit("Leash Test USDC") {}

    function decimals() public pure override returns (uint8) {
        return 6;
    }

    function mint(address to, uint256 amount) external {
        if (amount > MAX_MINT) revert MintTooLarge();
        _mint(to, amount);
    }
}
