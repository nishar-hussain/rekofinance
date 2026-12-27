// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {IERC20} from "openzeppelin-contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "openzeppelin-contracts/token/ERC20/utils/SafeERC20.sol";
import {IEVC} from "ethereum-vault-connector/interfaces/IEthereumVaultConnector.sol";
import {BlueEulerPolicy} from "./BlueEulerPolicy.sol";

/// @notice Inventory-funded exact-input swap for demo assets used by the Euler leverage flow.
contract DemoEulerSwap {
    using SafeERC20 for IERC20;

    BlueEulerPolicy public immutable policy;

    constructor(BlueEulerPolicy policy_) {
        policy = policy_;
    }

    function quote(address collateral, uint256 amountIn) public view returns (uint256) {
        (, uint128 price,,,) = policy.markets(collateral);
        require(price != 0, "unknown market");
        // amountIn is 6-decimal USDC. Stock output stays 18 decimals.
        return (amountIn * 9975 / 10_000) * 1e30 / uint256(price);
    }

    function buy(address collateral, uint256 amountIn, uint256 minOut, uint256 deadline) external {
        IEVC evc = policy.evc();
        require(msg.sender == address(evc) && block.timestamp <= deadline, "invalid swap");
        (address account,) = evc.getCurrentOnBehalfOfAccount(address(0));
        (address token,,,,) = policy.markets(collateral);
        uint256 amountOut = quote(collateral, amountIn);
        require(amountOut != 0 && amountOut >= minOut, "swap limit");
        IERC20(policy.debtAsset()).safeTransferFrom(account, address(this), amountIn);
        IERC20(token).safeTransfer(account, amountOut);
    }
}
