// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Math} from "openzeppelin-contracts/utils/math/Math.sol";
import {IEVault} from "evk/EVault/IEVault.sol";
import {IEVC} from "ethereum-vault-connector/interfaces/IEthereumVaultConnector.sol";
import {IPriceOracle} from "evk/interfaces/IPriceOracle.sol";
import {MarketCalendar} from "blue/src/MarketCalendar.sol";

/// @notice Blue policy for its HashKey testnet vaults. Euler remains responsible for debt and liquidation.
contract BlueEulerPolicy is IPriceOracle {
    error Unauthorized();
    error BorrowBlocked();
    error CollateralLocked();
    error InvalidPrice();

    bytes4 private constant BORROW = bytes4(keccak256("borrow(uint256,address)"));
    bytes4 private constant TRANSFER_FROM = bytes4(keccak256("transferFrom(address,address,uint256)"));
    bytes4 private constant TRANSFER_FROM_MAX = bytes4(keccak256("transferFromMax(address,address)"));
    bytes4 private constant WITHDRAW = bytes4(keccak256("withdraw(uint256,address,address)"));
    bytes4 private constant REDEEM = bytes4(keccak256("redeem(uint256,address,address)"));
    uint256 public constant HEARTBEAT = 10 minutes;
    uint256 public constant RECOVERY = 30 minutes;
    uint256 public constant PRICE_MAX_AGE = 24 hours;
    uint256 public constant BORROW_PRICE_MAX_AGE = 1 hours;

    struct Market {
        address token;
        uint128 price;
        uint64 priceAt;
        uint64 healthySince;
        uint64 lastReport;
    }

    string public constant name = "Blue synthetic USD testnet quotes";
    address public immutable admin;
    address public keeper;
    IEVC public immutable evc;
    MarketCalendar public immutable calendar;
    IEVault public debtVault;
    address public immutable debtAsset;
    mapping(address => uint64) public eligibleUntil;
    mapping(address => Market) public markets;

    constructor(address admin_, address keeper_, IEVC evc_, MarketCalendar calendar_, address debtAsset_) {
        admin = admin_;
        keeper = keeper_;
        evc = evc_;
        calendar = calendar_;
        debtAsset = debtAsset_;
    }

    function initialize(IEVault debtVault_) external {
        if (msg.sender != admin || address(debtVault) != address(0)) revert Unauthorized();
        debtVault = debtVault_;
    }

    function list(address vault, address token, uint128 price) external {
        if (msg.sender != admin || markets[vault].token != address(0) || price == 0) revert Unauthorized();
        markets[vault] = Market(token, price, uint64(block.timestamp), 0, 0);
    }

    function setEligibility(address account, uint64 expiry) external {
        if (msg.sender != admin) revert Unauthorized();
        eligibleUntil[account] = expiry;
    }

    function report(address vault, bool healthy) external {
        if (msg.sender != keeper) revert Unauthorized();
        Market storage market = markets[vault];
        if (market.token == address(0)) revert Unauthorized();
        if (!healthy) {
            market.healthySince = 0;
            market.lastReport = 0;
            return;
        }
        if (market.healthySince == 0 || block.timestamp - market.lastReport >= HEARTBEAT) {
            market.healthySince = uint64(block.timestamp);
        }
        market.lastReport = uint64(block.timestamp);
        // The demo uses fixed synthetic prices. A report renews the existing quote.
        market.priceAt = uint64(block.timestamp);
    }

    function setDemoPrice(address vault, uint128 price) external {
        if (msg.sender != admin || markets[vault].token == address(0) || price == 0) revert Unauthorized();
        Market storage market = markets[vault];
        market.price = price;
        market.priceAt = uint64(block.timestamp);
        market.healthySince = 0;
        market.lastReport = 0;
    }

    function borrowingLtv(address vault) public view returns (uint16) {
        Market memory market = markets[vault];
        if (
            market.token == address(0) || market.healthySince == 0 || block.timestamp - market.healthySince < RECOVERY
                || block.timestamp - market.lastReport >= HEARTBEAT
                || block.timestamp - market.priceAt > BORROW_PRICE_MAX_AGE
        ) return 0;
        uint8 state = uint8(calendar.status(market.token));
        if (state == 0) return 5_000;
        if (state == 1) return 4_600;
        if (state == 2) return 4_000;
        if (state == 3) return 3_500;
        return 0;
    }

    function getQuote(uint256 amount, address base, address quote) public view returns (uint256) {
        if (quote != debtAsset) revert InvalidPrice();
        if (base == debtAsset) return amount;
        Market memory market = markets[base];
        if (
            market.token == address(0) || block.timestamp - market.priceAt > PRICE_MAX_AGE
                || uint8(calendar.status(market.token)) == 5
        ) revert InvalidPrice();
        return Math.mulDiv(IEVault(base).convertToAssets(amount), market.price, 1 ether);
    }

    function getQuotes(uint256 amount, address base, address quote) external view returns (uint256 bid, uint256 ask) {
        bid = getQuote(amount, base, quote);
        ask = bid;
    }

    function isHookTarget() external pure returns (bytes4) {
        return this.isHookTarget.selector;
    }

    fallback() external {
        address account;
        assembly { account := shr(96, calldataload(sub(calldatasize(), 20))) }

        if (msg.sender == address(debtVault)) {
            if (msg.sig != BORROW || eligibleUntil[account] <= block.timestamp) revert BorrowBlocked();
            address[] memory collaterals = evc.getCollaterals(account);
            if (collaterals.length != 1) revert BorrowBlocked();
            address collateral = collaterals[0];
            uint256 ltv = borrowingLtv(collateral);
            if (ltv == 0) revert BorrowBlocked();
            (uint256 amount,) = abi.decode(msg.data[4:68], (uint256, address));
            uint256 collateralValue = getQuote(IEVault(collateral).balanceOf(account), collateral, debtAsset);
            uint256 limit = Math.mulDiv(collateralValue, ltv, 10_000);
            uint256 debt = debtVault.debtOf(account);
            if (debt > limit || amount > limit - debt) revert BorrowBlocked();
            return;
        }

        if (markets[msg.sender].token == address(0)) revert Unauthorized();
        if (evc.isControlCollateralInProgress()) return;
        if (msg.sig == WITHDRAW || msg.sig == REDEEM) {
            (,, account) = abi.decode(msg.data[4:100], (uint256, address, address));
        } else if (msg.sig == TRANSFER_FROM || msg.sig == TRANSFER_FROM_MAX) {
            (account,) = abi.decode(msg.data[4:68], (address, address));
        }
        if (debtVault.debtOf(account) != 0) revert CollateralLocked();
    }
}
