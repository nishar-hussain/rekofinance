import { isAddress, parseAbi, zeroAddress, type Address } from "viem";
import { hashkeyTestnet } from "viem/chains";
import { STOCKS } from "../blue/pool";

export const chain = {
  ...hashkeyTestnet,
  name: "HashKey Chain Testnet",
  rpcUrls: { default: { http: [process.env.NEXT_PUBLIC_HSK_RPC_URL?.trim() || "https://testnet.hsk.xyz"] } },
};

const addresses = ["evc", "debtVault", "stable", "policy", "calendar", "swap", "factory"] as const;
export const isContractAddress = (entry: unknown): entry is Address =>
  typeof entry === "string" && isAddress(entry) && entry !== zeroAddress;

export function parseDeployment(raw: string | undefined) {
  if (!raw?.trim()) return undefined;
  const data = JSON.parse(raw);
  if (data?.chainId !== chain.id || !addresses.every(key => isContractAddress(data[key])) ||
      !STOCKS.every(({ id }) => Array.isArray(data.markets?.[id]) && data.markets[id].length === 2 &&
        data.markets[id].every(isContractAddress))) throw new Error("Invalid HashKey Euler deployment manifest.");
  return data as Record<(typeof addresses)[number], Address> & {
    markets: Record<(typeof STOCKS)[number]["id"], [Address, Address]>;
  };
}

export const deployment = parseDeployment(process.env.NEXT_PUBLIC_EULER_DEPLOYMENT);
export const vaultAbi = parseAbi([
  "function interestRate() view returns (uint256)",
  "function interestFee() view returns (uint16)",
  "function caps() view returns (uint16,uint16)",
  "function LTVLiquidation(address) view returns (uint16)",
  "function asset() view returns (address)",
  "function balanceOf(address) view returns (uint256)",
  "function convertToAssets(uint256) view returns (uint256)",
  "function cash() view returns (uint256)",
  "function totalAssets() view returns (uint256)",
  "function totalBorrows() view returns (uint256)",
  "function debtOf(address) view returns (uint256)",
  "function accountLiquidity(address,bool) view returns (uint256,uint256)",
  "function deposit(uint256,address) returns (uint256)",
  "function withdraw(uint256,address,address) returns (uint256)",
  "function borrow(uint256,address) returns (uint256)",
  "function repay(uint256,address) returns (uint256)",
]);
export const evcAbi = parseAbi([
  "function enableController(address,address)",
  "function enableCollateral(address,address)",
  "function disableCollateral(address,address)",
  "function getCollaterals(address) view returns (address[])",
  "function batch((address targetContract,address onBehalfOfAccount,uint256 value,bytes data)[]) payable",
]);
export const policyAbi = parseAbi([
  "function eligibleUntil(address) view returns (uint64)",
  "function borrowingLtv(address) view returns (uint16)",
  "function markets(address) view returns (address,uint128,uint64,uint64,uint64)",
]);
export const swapAbi = parseAbi([
  "function quote(address,uint256) view returns (uint256)",
  "function buy(address,uint256,uint256,uint256)",
]);
