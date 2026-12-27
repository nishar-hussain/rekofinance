// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Script} from "forge-std/Script.sol";
import {EthereumVaultConnector} from "ethereum-vault-connector/EthereumVaultConnector.sol";
import {EVault} from "evk/EVault/EVault.sol";
import {IEVault} from "evk/EVault/IEVault.sol";
import {Base} from "evk/EVault/shared/Base.sol";
import {Dispatch} from "evk/EVault/Dispatch.sol";
import {Initialize} from "evk/EVault/modules/Initialize.sol";
import {Token} from "evk/EVault/modules/Token.sol";
import {Vault} from "evk/EVault/modules/Vault.sol";
import {Borrowing} from "evk/EVault/modules/Borrowing.sol";
import {Liquidation} from "evk/EVault/modules/Liquidation.sol";
import {RiskManager} from "evk/EVault/modules/RiskManager.sol";
import {BalanceForwarder} from "evk/EVault/modules/BalanceForwarder.sol";
import {Governance} from "evk/EVault/modules/Governance.sol";
import "evk/EVault/shared/Constants.sol";
import {GenericFactory} from "evk/GenericFactory/GenericFactory.sol";
import {ProtocolConfig} from "evk/ProtocolConfig/ProtocolConfig.sol";
import {SequenceRegistry} from "evk/SequenceRegistry/SequenceRegistry.sol";
import {IRMLinearKink} from "evk/InterestRateModels/IRMLinearKink.sol";
import {MarketCalendar} from "blue/src/MarketCalendar.sol";
import {UsMarketHolidays} from "blue/script/UsMarketHolidays.sol";
import {MockBStock} from "blue/src/mocks/MockBStock.sol";
import {BlueEulerPolicy} from "../src/BlueEulerPolicy.sol";
import {DemoEulerSwap} from "../src/DemoEulerSwap.sol";
import {MockUSDC} from "../src/MockUSDC.sol";
import {MarketCatalog} from "./MarketCatalog.sol";

contract DeployEuler is MarketCatalog, UsMarketHolidays {
    struct Deployment {
        EthereumVaultConnector evc;
        IEVault debt;
        MockUSDC stable;
        BlueEulerPolicy policy;
        DemoEulerSwap swap;
        MarketCalendar calendar;
        GenericFactory factory;
        string[] symbols;
        IEVault[] collaterals;
        MockBStock[] stocks;
    }

    function run() external virtual {
        require(block.chainid == 763373 || block.chainid == 133, "Ink Sepolia or local rehearsal only");
        vm.startBroadcast();
        (, address admin,) = vm.readCallers();
        Deployment memory d = deploy(admin, vm.envAddress("BLUE_KEEPER"), vm.envOr("BLUE_DEMO_RECIPIENT", admin));
        vm.stopBroadcast();
        writeManifest(d);
    }

    function deploy(address admin, address keeper, address recipient) internal returns (Deployment memory d) {
        require(keeper != address(0) && recipient != address(0), "missing role");
        d.evc = new EthereumVaultConnector();
        d.calendar = new MarketCalendar(admin, keeper, 7 days, false);
        _seedHolidays(d.calendar);
        // Ink Sepolia uses Circle USDC. Local rehearsal deploys a six-decimal stand-in.
        d.stable = block.chainid == 763373
            ? MockUSDC(0xFabab97dCE620294D2B0b0e46C68964e326300Ac)
            : new MockUSDC();
        d.policy = new BlueEulerPolicy(admin, keeper, d.evc, d.calendar, address(d.stable));
        d.swap = new DemoEulerSwap(d.policy);
        d.factory = deployFactory(d.evc, admin);
        d.debt = createVault(d.factory, d.policy, address(d.stable), address(d.stable));
        d.policy.initialize(d.debt);
        d.debt.setHookConfig(address(d.policy), OP_BORROW | OP_PULL_DEBT | OP_FLASHLOAN);
        d.debt.setMaxLiquidationDiscount(1_000);
        d.debt.setLiquidationCoolOffTime(1);
        d.debt.setInterestRateModel(address(new IRMLinearKink(634195839675291730, 6e8, 7e9, 3435973836)));
        d.debt.setCaps((100 << 6) | 9, (50 << 6) | 9); // 1,000 USDC supplied, 500 USDC borrowed.
        d.policy.setEligibility(recipient, uint64(block.timestamp + 7 days));

        string memory json = marketCatalog();
        uint256 count = stockCount(json);
        d.symbols = new string[](count);
        d.collaterals = new IEVault[](count);
        d.stocks = new MockBStock[](count);
        for (uint256 i; i < count; ++i) {
            d.symbols[i] = stockId(json, i);
            (d.stocks[i], d.collaterals[i]) = listMarket(
                d.factory, d.policy, d.debt, d.swap, address(d.stable), recipient,
                stockName(json, i), stockTicker(json, i), stockPrice(json, i)
            );
        }

        if (block.chainid != 763373) {
            d.stable.mint(admin, 500e6);
            d.stable.approve(address(d.debt), 500e6);
            d.debt.deposit(500e6, admin);
            d.stable.mint(recipient, 500e6);
        }
    }

    function listMarket(
        GenericFactory factory,
        BlueEulerPolicy policy,
        IEVault debt,
        DemoEulerSwap swap,
        address stable,
        address recipient,
        string memory name,
        string memory ticker,
        uint128 price
    ) internal returns (MockBStock stock, IEVault collateral) {
        stock = new MockBStock(name, ticker);
        collateral = createVault(factory, policy, address(stock), stable);
        collateral.setHookConfig(address(policy), OP_WITHDRAW | OP_REDEEM | OP_TRANSFER);
        collateral.setCaps(0, 1); // Zero borrowing.
        policy.list(address(collateral), address(stock), price);
        debt.setLTV(address(collateral), 5_000, 6_250, 0);
        stock.mint(recipient, 10 ether);
        stock.mint(address(swap), 100 ether);
    }

    function createVault(GenericFactory factory, BlueEulerPolicy policy, address asset, address stable)
        internal
        returns (IEVault)
    {
        return IEVault(factory.createProxy(address(0), false, abi.encodePacked(asset, policy, stable)));
    }

    function deployFactory(EthereumVaultConnector evc, address admin) internal returns (GenericFactory factory) {
        Base.Integrations memory integrations = Base.Integrations(
            address(evc),
            address(new ProtocolConfig(admin, admin)),
            address(new SequenceRegistry()),
            address(0),
            address(0)
        );
        Dispatch.DeployedModules memory modules = Dispatch.DeployedModules({
            initialize: address(new Initialize(integrations)),
            token: address(new Token(integrations)),
            vault: address(new Vault(integrations)),
            borrowing: address(new Borrowing(integrations)),
            liquidation: address(new Liquidation(integrations)),
            riskManager: address(new RiskManager(integrations)),
            balanceForwarder: address(new BalanceForwarder(integrations)),
            governance: address(new Governance(integrations))
        });
        factory = new GenericFactory(admin);
        factory.setImplementation(address(new EVault(integrations, modules)));
    }

    function writeManifest(Deployment memory d) internal {
        string memory markets = "{";
        for (uint256 i; i < d.symbols.length; ++i) {
            markets = string.concat(
                markets,
                i == 0 ? "" : ",",
                "\"", d.symbols[i], "\":[\"", vm.toString(address(d.stocks[i])), "\",\"", vm.toString(address(d.collaterals[i])), "\"]"
            );
        }
        markets = string.concat(markets, "}");
        string memory json = string.concat(
            "{\"calendar\":\"", vm.toString(address(d.calendar)),
            "\",\"chainId\":", vm.toString(block.chainid),
            ",\"debtVault\":\"", vm.toString(address(d.debt)),
            "\",\"evc\":\"", vm.toString(address(d.evc)),
            "\",\"factory\":\"", vm.toString(address(d.factory)),
            "\",\"markets\":", markets,
            ",\"policy\":\"", vm.toString(address(d.policy)),
            "\",\"stable\":\"", vm.toString(address(d.stable)),
            "\",\"swap\":\"", vm.toString(address(d.swap)),
            "\"}"
        );
        vm.writeJson(json, block.chainid == 763373 ? "deployments/ink-sepolia.json" : "deployments/hashkey-testnet.json");
    }
}
