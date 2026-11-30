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

contract DeployEuler is Script, UsMarketHolidays {
    struct Deployment {
        EthereumVaultConnector evc;
        IEVault debt;
        MockBStock stable;
        BlueEulerPolicy policy;
        DemoEulerSwap swap;
        MarketCalendar calendar;
        GenericFactory factory;
        string[5] symbols;
        IEVault[5] collaterals;
        MockBStock[5] stocks;
    }

    function run() external {
        require(block.chainid == 133, "HashKey testnet only");
        vm.startBroadcast();
        (, address admin,) = vm.readCallers();
        Deployment memory d = deploy(admin, vm.envAddress("BLUE_KEEPER"), vm.envOr("BLUE_DEMO_RECIPIENT", admin));
        vm.stopBroadcast();

        string memory markets;
        for (uint256 i; i < d.symbols.length; ++i) {
            address[] memory pair = new address[](2);
            pair[0] = address(d.stocks[i]);
            pair[1] = address(d.collaterals[i]);
            markets = vm.serializeAddress("markets", d.symbols[i], pair);
        }
        vm.serializeUint("deployment", "chainId", block.chainid);
        vm.serializeAddress("deployment", "evc", address(d.evc));
        vm.serializeAddress("deployment", "debtVault", address(d.debt));
        vm.serializeAddress("deployment", "stable", address(d.stable));
        vm.serializeAddress("deployment", "policy", address(d.policy));
        vm.serializeAddress("deployment", "swap", address(d.swap));
        vm.serializeAddress("deployment", "calendar", address(d.calendar));
        vm.serializeAddress("deployment", "factory", address(d.factory));
        vm.writeJson(vm.serializeString("deployment", "markets", markets), "deployments/hashkey-testnet.json");
    }

    function deploy(address admin, address keeper, address recipient) internal returns (Deployment memory d) {
        require(keeper != address(0) && recipient != address(0), "missing role");
        d.evc = new EthereumVaultConnector();
        d.calendar = new MarketCalendar(admin, keeper, 7 days, false);
        _seedHolidays(d.calendar);
        d.stable = new MockBStock("Blue Mock USDT", "mUSDT");
        d.policy = new BlueEulerPolicy(admin, keeper, d.evc, d.calendar, address(d.stable));
        d.swap = new DemoEulerSwap(d.policy);
        d.factory = deployFactory(d.evc, admin);
        d.debt = createVault(d, address(d.stable));
        d.policy.initialize(d.debt);
        d.debt.setHookConfig(address(d.policy), OP_BORROW | OP_PULL_DEBT | OP_FLASHLOAN);
        d.debt.setMaxLiquidationDiscount(1_000);
        d.debt.setLiquidationCoolOffTime(1);
        d.debt.setInterestRateModel(address(new IRMLinearKink(634195839675291730, 6e8, 7e9, 3435973836)));
        d.debt.setCaps((100 << 6) | 21, (5 << 6) | 22); // 1,000 supplied, 500 borrowed.
        d.policy.setEligibility(recipient, uint64(block.timestamp + 7 days));

        d.symbols = ["TSLAB", "NVDAB", "QQQB", "SPCXB", "GOOGLB"];
        uint128[5] memory prices = [uint128(381.84 ether), 150.65 ether, 636.47 ether, 129.32 ether, 275.45 ether];
        for (uint256 i; i < d.symbols.length; ++i) {
            d.stocks[i] = new MockBStock(string.concat("Blue Mock ", d.symbols[i]), string.concat("m", d.symbols[i]));
            d.collaterals[i] = createVault(d, address(d.stocks[i]));
            d.collaterals[i].setHookConfig(address(d.policy), OP_WITHDRAW | OP_REDEEM | OP_TRANSFER);
            d.collaterals[i].setCaps(0, 1); // Zero borrowing.
            d.policy.list(address(d.collaterals[i]), address(d.stocks[i]), prices[i]);
            d.debt.setLTV(address(d.collaterals[i]), 5_000, 6_250, 0);
            d.stocks[i].mint(recipient, 10 ether);
            d.stocks[i].mint(address(d.swap), 100 ether);
        }

        d.stable.mint(admin, 500 ether);
        d.stable.approve(address(d.debt), 500 ether);
        d.debt.deposit(500 ether, admin);
        d.stable.mint(recipient, 500 ether);
    }

    function createVault(Deployment memory d, address asset) private returns (IEVault) {
        return IEVault(d.factory.createProxy(address(0), false, abi.encodePacked(asset, d.policy, d.stable)));
    }

    function deployFactory(EthereumVaultConnector evc, address admin) private returns (GenericFactory factory) {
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
}
