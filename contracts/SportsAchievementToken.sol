// SPDX-License-Identifier: MIT
pragma solidity 0.8.20;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/**
 * @title SportsAchievementToken
 * @author Sports Achievement Token Project Team
 * @notice Fixed-supply ERC-20 educational prototype token representing
 *         college sports council recognition credits (SAT).
 * @dev
 *  - Token Name: Sports Achievement Token
 *  - Token Symbol: SAT
 *  - Decimals: 18 (inherited default from OpenZeppelin ERC20)
 *  - Total Supply: 1,000,000 SAT (minted exactly once to deployer)
 *  - No external mint function
 *  - No burn functionality
 *  - No payable checkout
 *  - No custom ownership or privileged admin roles
 *
 *  Activity labels and award previews exist solely in the web interface.
 *  This contract records only token balances, transfers, approvals, and allowances.
 */
contract SportsAchievementToken is ERC20 {
    /// @notice Fixed total supply of 1,000,000 SAT (in base wei units, 18 decimals).
    uint256 public constant INITIAL_SUPPLY = 1_000_000 * 10 ** 18;

    /**
     * @notice Deploys SAT and mints the entire fixed supply once to the deployer (treasury).
     */
    constructor() ERC20("Sports Achievement Token", "SAT") {
        _mint(msg.sender, INITIAL_SUPPLY);
    }
}
