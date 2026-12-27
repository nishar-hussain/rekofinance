// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {stdJson} from "forge-std/StdJson.sol";
import {IEVC} from "ethereum-vault-connector/interfaces/IEthereumVaultConnector.sol";
import {IEVault} from "evk/EVault/IEVault.sol";
import {GenericFactory} from "evk/GenericFactory/GenericFactory.sol";
import {IRMLinearKink} from "evk/InterestRateModels/IRMLinearKink.sol";
import {MarketCalendar} from "blue/src/MarketCalendar.sol";
import {MockBStock} from "blue/src/mocks/MockBStock.sol";
import "evk/EVault/shared/Constants.sol";
import {BlueEulerPolicy} from "../src/BlueEulerPolicy.sol";
import {DemoEulerSwap} from "../src/DemoEulerSwap.sol";
import {DeployEuler} from "./Deploy.s.sol";

/// @notice Redeploys vaults against a policy with no recovery delay. Existing stock tokens and USDC stay in place.
contract ReplaceEulerPolicy is DeployEuler {
    using stdJson for string;

    function run() external override {
        require(block.chainid == 763373, "Ink Sepolia only");
        string memory manifest = vm.readFile("deployments/ink-sepolia.json");
        string memory catalog = marketCatalog();
        uint256 count = stockCount(catalog);

        address admin = msg.sender;
        address keeper = vm.envAddress("BLUE_KEEPER");
        address recipient = vm.envOr("BLUE_DEMO_RECIPIENT", admin);
        IEVC evc = IEVC(manifest.readAddress(".evc"));
        MarketCalendar calendar = MarketCalendar(manifest.readAddress(".calendar"));
        GenericFactory factory = GenericFactory(manifest.readAddress(".factory"));
        address stable = manifest.readAddress(".stable");
        BlueEulerPolicy previous = BlueEulerPolicy(manifest.readAddress(".policy"));

        vm.startBroadcast();
        BlueEulerPolicy policy = new BlueEulerPolicy(admin, keeper, evc, calendar, stable);
        DemoEulerSwap swap = new DemoEulerSwap(policy);
        IEVault debt = createVault(factory, policy, stable, stable);
        policy.initialize(debt);
        debt.setHookConfig(address(policy), OP_BORROW | OP_PULL_DEBT | OP_FLASHLOAN);
        debt.setMaxLiquidationDiscount(1_000);
        debt.setLiquidationCoolOffTime(1);
        debt.setInterestRateModel(address(new IRMLinearKink(634195839675291730, 6e8, 7e9, 3435973836)));
        debt.setCaps((100 << 6) | 9, (50 << 6) | 9);
        policy.setEligibility(recipient, previous.eligibleUntil(recipient));

        address[] memory tokens = new address[](count);
        address[] memory vaults = new address[](count);
        string[] memory ids = new string[](count);
        for (uint256 i; i < count; ++i) {
            ids[i] = stockId(catalog, i);
            tokens[i] = manifest.readAddressArray(string.concat(".markets.", ids[i]))[0];
            vaults[i] = relist(factory, policy, debt, swap, stable, tokens[i], stockPrice(catalog, i));
        }
        vm.stopBroadcast();

        writeNext(manifest, policy, swap, debt, ids, tokens, vaults);
    }

    function relist(
        GenericFactory factory,
        BlueEulerPolicy policy,
        IEVault debt,
        DemoEulerSwap swap,
        address stable,
        address token,
        uint128 price
    ) internal returns (address vault) {
        IEVault collateral = createVault(factory, policy, token, stable);
        collateral.setHookConfig(address(policy), OP_WITHDRAW | OP_REDEEM | OP_TRANSFER);
        collateral.setCaps(0, 1);
        policy.list(address(collateral), token, price);
        debt.setLTV(address(collateral), 5_000, 6_250, 0);
        MockBStock(token).mint(address(swap), 100 ether);
        return address(collateral);
    }

    function writeNext(
        string memory manifest,
        BlueEulerPolicy policy,
        DemoEulerSwap swap,
        IEVault debt,
        string[] memory ids,
        address[] memory tokens,
        address[] memory vaults
    ) internal {
        string memory markets = "{";
        for (uint256 i; i < ids.length; ++i) {
            markets = string.concat(
                markets,
                i == 0 ? "" : ",",
                "\"", ids[i], "\":[\"", vm.toString(tokens[i]), "\",\"", vm.toString(vaults[i]), "\"]"
            );
        }
        string memory json = string.concat(
            "{\"calendar\":\"", vm.toString(manifest.readAddress(".calendar")),
            "\",\"chainId\":763373,\"debtVault\":\"", vm.toString(address(debt)),
            "\",\"evc\":\"", vm.toString(manifest.readAddress(".evc")),
            "\",\"factory\":\"", vm.toString(manifest.readAddress(".factory")),
            "\",\"markets\":", markets, "}",
            ",\"policy\":\"", vm.toString(address(policy)),
            "\",\"stable\":\"", vm.toString(manifest.readAddress(".stable")),
            "\",\"swap\":\"", vm.toString(address(swap)),
            "\"}"
        );
        vm.writeJson(json, "deployments/ink-sepolia.next.json");
    }
}
