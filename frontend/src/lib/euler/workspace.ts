import { erc20Abi, formatEther, type Address, type PublicClient } from "viem";
import type { StockId } from "../blue/pool";
import { chain, deployment, policyAbi, vaultAbi } from "./contracts";

export const formatVaultAmount = (amount: bigint | undefined, precision = 4) =>
  amount === undefined
    ? "—"
    : Number(formatEther(amount)).toLocaleString("en-US", { maximumFractionDigits: precision });

export async function readEulerWorkspace(client: PublicClient, account: Address | undefined, markets: readonly StockId[]) {
  if (!deployment) throw new Error("Missing Euler deployment.");
  if (await client.getChainId() !== chain.id) throw new Error("The RPC is not on HashKey Chain Testnet.");
  const { debtVault, policy, stable, markets: configuredMarkets } = deployment;
  const debtContract = { address: debtVault, abi: vaultAbi } as const;
  const [liquidity, totalAssets, totalBorrows, shares, debt, eligibility, walletBalance] = await Promise.all([
    client.readContract({ ...debtContract, functionName: "cash" }),
    client.readContract({ ...debtContract, functionName: "totalAssets" }),
    client.readContract({ ...debtContract, functionName: "totalBorrows" }),
    account && client.readContract({ ...debtContract, functionName: "balanceOf", args: [account] }),
    account && client.readContract({ ...debtContract, functionName: "debtOf", args: [account] }),
    account && client.readContract({ address: policy, abi: policyAbi, functionName: "eligibleUntil", args: [account] }),
    account && client.readContract({ address: stable, abi: erc20Abi, functionName: "balanceOf", args: [account] }),
  ]);

  const [supplied, health, collateralMarkets] = await Promise.all([
    shares === undefined
      ? undefined
      : client.readContract({ ...debtContract, functionName: "convertToAssets", args: [shares] }),
    account && debt
      ? client.readContract({ ...debtContract, functionName: "accountLiquidity", args: [account, true] }).catch(() => undefined)
      : undefined,
    Promise.all(markets.map(async id => {
      const [token, address] = configuredMarkets[id];
      const vault = { address, abi: vaultAbi } as const;
      try {
        const [ltv, market, collateralShares, stockBalance] = await Promise.all([
          client.readContract({ address: policy, abi: policyAbi, functionName: "borrowingLtv", args: [address] }),
          client.readContract({ address: policy, abi: policyAbi, functionName: "markets", args: [address] }),
          account && client.readContract({ ...vault, functionName: "balanceOf", args: [account] }),
          account && client.readContract({ address: token, abi: erc20Abi, functionName: "balanceOf", args: [account] }),
        ]);
        const collateral = collateralShares === undefined
          ? undefined
          : await client.readContract({ ...vault, functionName: "convertToAssets", args: [collateralShares] });
        return { id, data: { ltv, price: market[1], collateral, stockBalance } };
      } catch {
        return { id, data: undefined };
      }
    })),
  ]);
  return { liquidity, totalAssets, totalBorrows, supplied, debt, eligibility, walletBalance, health, collateralMarkets };
}

export type EulerWorkspace = Awaited<ReturnType<typeof readEulerWorkspace>>;
