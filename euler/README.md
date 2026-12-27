# Reko Finance on Ink Sepolia

The current application targets **Ink Sepolia (763373)**. It deploys a dedicated Euler Vault Kit factory, Ethereum Vault Connector (EVC), one USDT liability vault and five mock stock collateral vaults. The public Euler registry is not used for this deployment. [Ink network settings](https://docs.inkonchain.com/general/network-information)

## Migration plan and implementation

1. **Inventory the BNB app.** The old Aave pool shares USDT across five stock reserves and uses onchain market hours, dynamic borrowing limits, keeper heartbeats and eligibility. Its contracts, deployment records and historical docs remain available under the original paths.
2. **Deploy Euler.** Pin EVK v1.0.2 and its EVC dependency. Use one ERC-4626 vault for all debt and five collateral-only ERC-4626 vaults. Configure debt caps, interest, independent liquidation thresholds and immutable EVK proxy implementations. Mint test assets, seed liquidity and fund the demo swap inventory.
3. **Enforce new borrowing policy onchain.** Check the EVC-authenticated borrower, expiry of admin-granted eligibility, exactly one enabled collateral at each new draw, keeper freshness and session-specific LTV. Disable debt pulls and flash loans in the demo. Euler settles interest, health and liquidations. Collateral share withdrawals and transfers are blocked while the corresponding account has Blue debt. Repayment and Euler liquidation remain available under their own checks. The vault applies one aggregate borrow cap. This version has no separate debt cap or immutable debt attribution for each stock.
4. **Connect the app and keeper.** Configure a chain-bound manifest. Earn, Borrow, Dashboard and Simplified Mode use Euler directly. Simplified Mode borrows, swaps and deposits in one EVC batch after token approvals. It increases a position with existing collateral. To close it, repay with wallet mUSDT and withdraw collateral. The new keeper checks Nasdaq halts, refreshes synthetic quote timestamps and fails closed on missing observations.
5. **Verify locally before a public launch.** Exercise supply and withdrawal, collateral, eligibility, borrowing, repayment, halt, keeper expiry, liquidation and an EVC leverage batch. Verify the frontend loads the deployed contracts and refuses transactions on other chains.

## Local rehearsal

From the repository root, install Foundry and fetch pinned upstream sources:

```sh
git clone --branch v1.0.2 --depth 1 https://github.com/euler-xyz/euler-vault-kit.git euler/lib/euler
git -C euler/lib/euler submodule update --init --depth 1
forge test --root euler
anvil --chain-id 763373 --port 18545
```

In a separate shell:

```sh
cd euler
mkdir -p deployments
BLUE_KEEPER=0x70997970C51812dc3A010C7d01b50e0d17dc79C8 \
BLUE_DEMO_RECIPIENT=0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65 \
forge script script/Deploy.s.sol:DeployEuler --rpc-url http://127.0.0.1:18545 \
  --sender 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266 --unlocked --broadcast --slow
```

The listed wallets are Anvil's local fixtures. For Ink Sepolia use a funded deployer with a keystore, its matching sender and your own role addresses. Use the official Ink Sepolia RPC, `https://rpc-gel-sepolia.inkonchain.com`. Keep deployment manifests from local Anvil separate from the public testnet manifest. The recipient receives mock tokens and seven days of demo eligibility. The deployment script accepts chain ID 763373, and chain ID 133 only for a local rehearsal.

### Frontend and keeper

```sh
cd frontend
npm ci
npm run dev
```

The frontend reads the root `.env`. Put the compact deployment JSON in `NEXT_PUBLIC_EULER_DEPLOYMENT` and the RPC in `NEXT_PUBLIC_INK_RPC_URL`. For Anvil, add its RPC to your wallet before connecting. Explorer links are for public testnet receipts.

From `keepers/`, install dependencies with `pnpm install --frozen-lockfile`. The keeper reads the same root `.env`, including `BLUE_EULER_MANIFEST`, `BLUE_INK_RPC_URL`, and `BLUE_KEEPER_PRIVATE_KEY`. Run `pnpm euler-keeper`. New borrowing follows the session loan-to-value and does not wait for a keeper report. An admin can issue demo eligibility with `setEligibility(address,uint64)` on the policy.

## Public deployment scope

This market uses mock assets, synthetic prices and prototype parameters. Mainnet would require chain-specific real collateral and a debt asset, validated oracle and issuer integration, production risk review, funding and an approved Euler deployment or appropriate license rights. EVK v1.0.2 is licensed under BUSL 1.1 with no additional production use grant and a stated license change date of April 24, 2029. [Pinned upstream license](https://github.com/euler-xyz/euler-vault-kit/blob/v1.0.2/LICENSE)
