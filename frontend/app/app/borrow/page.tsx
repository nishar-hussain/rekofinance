import type { Metadata } from "next";
import { isStockId } from "../../../src/lib/blue/pool";
import EulerApp from "../EulerApp";

export const metadata: Metadata = { title: "Borrow | Loki Finance on HashKey" };

export default async function Page({ searchParams }: { searchParams: Promise<{ market?: string | string[] }> }) {
  const market = (await searchParams).market;
  return isStockId(market) ? <EulerApp key={market} mode="borrow" initialStock={market} /> : <EulerApp mode="borrow" />;
}
