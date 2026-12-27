// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {stdJson} from "forge-std/StdJson.sol";
import {IEVault} from "evk/EVault/IEVault.sol";
import {GenericFactory} from "evk/GenericFactory/GenericFactory.sol";
import {MockBStock} from "blue/src/mocks/MockBStock.sol";
import {BlueEulerPolicy} from "../src/BlueEulerPolicy.sol";
import {DemoEulerSwap} from "../src/DemoEulerSwap.sol";
import {DeployEuler} from "./Deploy.s.sol";

/// @notice Lists any catalog stocks that are missing from the live Ink Sepolia manifest.
contract AddEulerMarkets is DeployEuler {
    using stdJson for string;

    function run() external override {
        require(block.chainid == 763373, "Ink Sepolia only");
        string memory manifest = vm.readFile("deployments/ink-sepolia.json");
        string memory catalog = marketCatalog();
        uint256 count = stockCount(catalog);
        require(count >= 50, "catalog too small");

        GenericFactory factory = GenericFactory(manifest.readAddress(".factory"));
        BlueEulerPolicy policy = BlueEulerPolicy(manifest.readAddress(".policy"));
        IEVault debt = IEVault(manifest.readAddress(".debtVault"));
        DemoEulerSwap swap = DemoEulerSwap(manifest.readAddress(".swap"));
        address stable = manifest.readAddress(".stable");
        address recipient = vm.envOr("BLUE_DEMO_RECIPIENT", msg.sender);

        address[] memory tokens = new address[](count);
        address[] memory vaults = new address[](count);
        string[] memory ids = new string[](count);

        vm.startBroadcast();
        for (uint256 i; i < count; ++i) {
            ids[i] = stockId(catalog, i);
            (tokens[i], vaults[i]) = ensureMarket(manifest, catalog, i, factory, policy, debt, swap, stable, recipient);
        }
        vm.stopBroadcast();

        writeNextManifest(manifest, ids, tokens, vaults);
    }

    function writeNextManifest(string memory manifest, string[] memory ids, address[] memory tokens, address[] memory vaults) internal {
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
            "\",\"chainId\":763373,\"debtVault\":\"", vm.toString(manifest.readAddress(".debtVault")),
            "\",\"evc\":\"", vm.toString(manifest.readAddress(".evc")),
            "\",\"factory\":\"", vm.toString(manifest.readAddress(".factory")),
            "\",\"markets\":", markets, "}",
            ",\"policy\":\"", vm.toString(manifest.readAddress(".policy")),
            "\",\"stable\":\"", vm.toString(manifest.readAddress(".stable")),
            "\",\"swap\":\"", vm.toString(manifest.readAddress(".swap")),
            "\"}"
        );
        // Keep the live manifest untouched until a successful broadcast is copied over.
        vm.writeJson(json, "deployments/ink-sepolia.next.json");
    }

    function ensureMarket(
        string memory manifest,
        string memory catalog,
        uint256 index,
        GenericFactory factory,
        BlueEulerPolicy policy,
        IEVault debt,
        DemoEulerSwap swap,
        address stable,
        address recipient
    ) internal returns (address token, address vault) {
        string memory marketKey = string.concat(".markets.", stockId(catalog, index));
        if (vm.keyExists(manifest, marketKey)) {
            address[] memory pair = manifest.readAddressArray(marketKey);
            (, uint128 price,,,) = policy.markets(pair[1]);
            uint128 next = stockPrice(catalog, index);
            if (price != next) policy.setDemoPrice(pair[1], next);
            return (pair[0], pair[1]);
        }
        (MockBStock stock, IEVault collateral) = listMarket(
            factory, policy, debt, swap, stable, recipient,
            stockName(catalog, index), stockTicker(catalog, index), stockPrice(catalog, index)
        );
        return (address(stock), address(collateral));
    }
}
