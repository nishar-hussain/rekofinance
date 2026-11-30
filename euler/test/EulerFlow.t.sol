// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {DeployEuler} from "../script/Deploy.s.sol";
import {IEVC} from "ethereum-vault-connector/interfaces/IEthereumVaultConnector.sol";
import {IBorrowing, ILiquidation} from "evk/EVault/IEVault.sol";
import {IMarketCalendar} from "blue/src/interfaces/IMarketCalendar.sol";
import {DemoEulerSwap} from "../src/DemoEulerSwap.sol";

contract EulerFlowTest is Test, DeployEuler {
    Deployment private market;
    address private admin = makeAddr("admin");
    address private keeper = makeAddr("keeper");
    address private borrower = makeAddr("borrower");

    function setUp() public {
        vm.chainId(133);
        vm.warp(1796040000);
        vm.startPrank(admin);
        market = deploy(admin, keeper, borrower);
        vm.stopPrank();
    }

    function reportHealthy(uint256 index) private {
        for (uint256 i; i < 5; ++i) {
            vm.prank(keeper);
            market.policy.report(address(market.collaterals[index]), true);
            if (i < 4) vm.warp(block.timestamp + 8 minutes);
        }
    }

    function supplyCollateral(uint256 index) private {
        market.stocks[index].approve(address(market.collaterals[index]), 10 ether);
        market.collaterals[index].deposit(2 ether, borrower);
        market.evc.enableCollateral(borrower, address(market.collaterals[index]));
        market.evc.enableController(borrower, address(market.debt));
    }

    function testSupplyBorrowHaltRepayWithdraw() public {
        reportHealthy(0);
        vm.startPrank(borrower);
        market.stable.approve(address(market.debt), type(uint256).max);
        market.debt.deposit(25 ether, borrower);
        market.debt.withdraw(25 ether, borrower, borrower);
        supplyCollateral(0);
        market.debt.borrow(100 ether, borrower);
        assertEq(market.debt.debtOf(borrower), 100 ether);
        vm.expectRevert();
        market.collaterals[0].withdraw(1 ether, borrower, borrower);
        vm.stopPrank();

        vm.prank(keeper);
        market.calendar.setOverride(address(market.stocks[0]), IMarketCalendar.MarketStatus.HALTED, 10 minutes);
        vm.startPrank(borrower);
        vm.expectRevert();
        market.debt.borrow(1 ether, borrower);
        market.debt.repay(type(uint256).max, borrower);
        assertEq(market.debt.debtOf(borrower), 0);
        market.collaterals[0].withdraw(2 ether, borrower, borrower);
        assertEq(market.stocks[0].balanceOf(borrower), 10 ether);
        vm.stopPrank();
    }

    function testAtomicLeverageAndExpiry() public {
        reportHealthy(1);
        vm.startPrank(borrower);
        supplyCollateral(1);
        market.stable.approve(address(market.swap), 40 ether);
        uint256 out = market.swap.quote(address(market.collaterals[1]), 40 ether);
        IEVC.BatchItem[] memory calls = new IEVC.BatchItem[](3);
        calls[0] =
            IEVC.BatchItem(address(market.debt), borrower, 0, abi.encodeCall(IBorrowing.borrow, (40 ether, borrower)));
        calls[1] = IEVC.BatchItem(
            address(market.swap),
            borrower,
            0,
            abi.encodeCall(DemoEulerSwap.buy, (address(market.collaterals[1]), 40 ether, out, block.timestamp + 30))
        );
        calls[2] = IEVC.BatchItem(
            address(market.collaterals[1]),
            borrower,
            0,
            abi.encodeWithSignature("deposit(uint256,address)", out, borrower)
        );
        market.evc.batch(calls);
        assertEq(market.debt.debtOf(borrower), 40 ether);
        assertGt(market.collaterals[1].balanceOf(borrower), 2 ether);
        vm.warp(block.timestamp + 10 minutes);
        vm.expectRevert();
        market.debt.borrow(1 ether, borrower);
        vm.stopPrank();
    }

    function testLiquidationUsesEulerDuringPriceDrop() public {
        reportHealthy(0);
        vm.startPrank(borrower);
        supplyCollateral(0);
        market.debt.borrow(100 ether, borrower);
        vm.stopPrank();
        vm.prank(admin);
        market.policy.setDemoPrice(address(market.collaterals[0]), 60 ether);
        vm.warp(block.timestamp + 2);
        address liquidator = makeAddr("liquidator");
        vm.prank(admin);
        market.stable.mint(liquidator, 200 ether);
        vm.startPrank(liquidator);
        address collateral = address(market.collaterals[0]);
        market.evc.enableController(liquidator, address(market.debt));
        market.evc.enableCollateral(liquidator, collateral);
        (uint256 repay,) = market.debt.checkLiquidation(liquidator, borrower, collateral);
        assertGt(repay, 0);
        IEVC.BatchItem[] memory calls = new IEVC.BatchItem[](2);
        market.stable.approve(address(market.debt), type(uint256).max);
        calls[0] = IEVC.BatchItem(
            address(market.debt),
            liquidator,
            0,
            abi.encodeCall(ILiquidation.liquidate, (borrower, collateral, repay, 0))
        );
        calls[1] = IEVC.BatchItem(
            address(market.debt), liquidator, 0, abi.encodeCall(IBorrowing.repay, (type(uint256).max, liquidator))
        );
        market.evc.batch(calls);
        assertGt(market.collaterals[0].balanceOf(liquidator), 0);
        assertLt(market.debt.debtOf(borrower), 100 ether);
        vm.stopPrank();
    }
}
