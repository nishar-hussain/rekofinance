// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Script} from "forge-std/Script.sol";
import {stdJson} from "forge-std/StdJson.sol";

abstract contract MarketCatalog is Script {
    using stdJson for string;

    function marketCatalog() internal view returns (string memory) {
        return vm.readFile("../frontend/src/lib/euler/stocks.json");
    }

    function stockCount(string memory json) internal pure returns (uint256) {
        return json.readUint(".count");
    }

    function stockPath(uint256 index, string memory field) internal pure returns (string memory) {
        return string.concat(".stocks[", vm.toString(index), "].", field);
    }

    function stockId(string memory json, uint256 index) internal pure returns (string memory) {
        return json.readString(stockPath(index, "id"));
    }

    function stockName(string memory json, uint256 index) internal pure returns (string memory) {
        return json.readString(stockPath(index, "name"));
    }

    function stockTicker(string memory json, uint256 index) internal pure returns (string memory) {
        return json.readString(stockPath(index, "ticker"));
    }

    function stockPrice(string memory json, uint256 index) internal pure returns (uint128) {
        return uint128(json.readUint(stockPath(index, "priceCents")) * 1e16);
    }
}
