import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { isAbsolute, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createPublicClient, createWalletClient, http, isAddress, isAddressEqual, parseAbi, type Address, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { inkSepolia } from "viem/chains";
import { NasdaqHaltSource } from "./halt/nasdaq.js";

const catalog = JSON.parse(readFileSync(fileURLToPath(new URL("../../frontend/src/lib/euler/stocks.json", import.meta.url)), "utf8")) as {
  stocks: { id: string; ticker: string }[];
};
const tickers = Object.fromEntries(catalog.stocks.map(stock => [stock.id, stock.ticker]));
const policyAbi = parseAbi(["function keeper() view returns (address)", "function calendar() view returns (address)", "function report(address,bool)"]);
const calendarAbi = parseAbi([
  "function status(address) view returns (uint8)",
  "function overrideOf(address) view returns (uint8,uint64)",
  "function setOverride(address,uint8,uint64)",
]);

function loadRootEnv() {
  const root = resolve(fileURLToPath(new URL("../..", import.meta.url)));
  const text = readFileSync(resolve(root, ".env"), "utf8");
  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const split = trimmed.indexOf("=");
    if (split < 1) continue;
    const key = trimmed.slice(0, split);
    if (process.env[key] === undefined) process.env[key] = trimmed.slice(split + 1);
  }
  return root;
}

async function main() {
  const root = loadRootEnv();
  const manifestSetting = process.env.BLUE_EULER_MANIFEST?.trim();
  const manifest = manifestSetting && !isAbsolute(manifestSetting) ? resolve(root, manifestSetting) : manifestSetting;
  const key = process.env.BLUE_KEEPER_PRIVATE_KEY?.trim();
  if (!manifest || !key || !/^0x[0-9a-fA-F]{64}$/.test(key)) throw new Error("Set BLUE_EULER_MANIFEST and BLUE_KEEPER_PRIVATE_KEY.");
  const record = JSON.parse(await readFile(manifest, "utf8"));
  if (record?.chainId !== 763373 || !isAddress(record.policy ?? "") || !isAddress(record.calendar ?? "")) {
    throw new Error("Expected an Ink Sepolia Euler manifest.");
  }
  const markets = Object.entries(tickers).map(([symbol, ticker]) => {
    const pair = record.markets?.[symbol];
    if (!Array.isArray(pair) || pair.length !== 2 || !pair.every(value => typeof value === "string" && isAddress(value))) {
      throw new Error(`Missing market ${symbol}.`);
    }
    return { symbol, ticker, token: pair[0] as Address, vault: pair[1] as Address };
  });
  const policy = { address: record.policy as Address, abi: policyAbi } as const;
  const calendar = { address: record.calendar as Address, abi: calendarAbi } as const;
  const transport = http(process.env.BLUE_INK_RPC_URL?.trim() || inkSepolia.rpcUrls.default.http[0]);
  const account = privateKeyToAccount(key as Hex);
  const client = createPublicClient({ chain: inkSepolia, transport });
  const wallet = createWalletClient({ chain: inkSepolia, transport, account });
  if (await client.getChainId() !== 763373) throw new Error("Use an Ink Sepolia RPC.");
  if (!isAddressEqual(await client.readContract({ ...policy, functionName: "keeper" }), account.address) ||
      !isAddressEqual(await client.readContract({ ...policy, functionName: "calendar" }), calendar.address)) {
    throw new Error("Keeper or calendar does not match the deployment.");
  }
  const nasdaq = new NasdaqHaltSource();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;
  async function send(request: Parameters<typeof wallet.writeContract>[0]) {
    const hash = await wallet.writeContract(request);
    if ((await client.waitForTransactionReceipt({ hash, timeout: 60_000 })).status !== "success") {
      throw new Error(`Transaction ${hash} reverted.`);
    }
  }
  async function cycle() {
    try {
      const observations = await Promise.allSettled(markets.map(market => nasdaq.check(market, Date.now())));
      const block = await client.getBlock();
      for (const [index, market] of markets.entries()) {
        if (stopped) break;
        const result = observations[index];
        const signal = result?.status === "fulfilled" ? result.value.state : "unknown";
        try {
          const state = await client.readContract({ ...calendar, functionName: "status", args: [market.token] });
          const healthy = signal === "ok" && state < 4;
          if (!healthy) {
            await send({ ...policy, functionName: "report", args: [market.vault, false] });
          }
          if (signal === "halted") {
            const [state, expiry] = await client.readContract({ ...calendar, functionName: "overrideOf", args: [market.token] });
            if (state !== 4 || expiry < block.timestamp + 300n) {
              await send({ ...calendar, functionName: "setOverride", args: [market.token, 4, 900n] });
            }
          }
          if (healthy) await send({ ...policy, functionName: "report", args: [market.vault, true] });
          console.log(`${market.symbol}: ${signal}`);
        } catch (error) {
          console.error(`${market.symbol} keeper write failed:`, error instanceof Error ? error.message.split("\n")[0] : error);
        }
      }
    } catch (error) {
      console.error("Euler keeper cycle failed:", error instanceof Error ? error.message.split("\n")[0] : error);
    } finally {
      if (!stopped && !process.argv.includes("--once")) timer = setTimeout(() => void cycle(), 240_000);
    }
  }
  const stop = () => { stopped = true; clearTimeout(timer); };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  await cycle();
}

void main().catch(error => {
  console.error(error instanceof Error ? error.message.split("\n")[0] : error);
  process.exitCode = 1;
});
