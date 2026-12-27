import catalog from "./stocks.json";

export const PRICE_AS_OF = catalog.asOf;
export const STOCKS = catalog.stocks;
export type StockId = (typeof STOCKS)[number]["id"];

const byId = new Map(STOCKS.map(stock => [stock.id, stock]));

export function stockById(id: StockId) {
  const stock = byId.get(id);
  if (!stock) throw new Error(`Unknown stock ${id}.`);
  return stock;
}

export const stockLabel = (id: StockId) => stockById(id).ticker;

export function formatStockPrice(cents: number) {
  return (cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formatDayChange(changeBps: number) {
  const pct = changeBps / 100;
  const sign = pct > 0 ? "+" : "";
  return `${sign}${pct.toFixed(2)}%`;
}

/** Deterministic session path that ends at the mock price and matches the day move. */
export function priceSeries(id: string, priceCents: number, changeBps: number, points = 28) {
  let seed = 2166136261;
  for (let i = 0; i < id.length; i++) seed = Math.imul(seed ^ id.charCodeAt(i), 16777619);
  const next = () => {
    seed = Math.imul(seed ^ (seed >>> 13), 1274126177);
    return ((seed >>> 0) % 1000) / 1000;
  };
  const end = priceCents / 100;
  const start = end / (1 + changeBps / 10_000);
  const values = [start];
  for (let i = 1; i < points - 1; i++) {
    const drift = start + (end - start) * (i / (points - 1));
    const wiggle = (next() - 0.5) * end * 0.012;
    values.push(Math.max(end * 0.92, drift + wiggle));
  }
  values.push(end);
  return values;
}
