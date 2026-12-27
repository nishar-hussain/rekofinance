import Image from "next/image";
import catalog from "../../src/lib/euler/stocks.json";

const TOKEN_IMAGES: Record<string, string> = {
  USDC: "/assets/tokens/usdc.png",
  USDT: "/assets/tokens/usdt.png",
  TSLAB: "/assets/tokens/tslab.png",
  TSLA: "/assets/tokens/tslab.png",
  NVDAB: "/assets/tokens/nvdab.png",
  NVDA: "/assets/tokens/nvdab.png",
  AAPLB: "/assets/tokens/aaplb.png",
  AAPL: "/assets/tokens/aaplb.png",
  QQQB: "/assets/tokens/qqqb.png",
  QQQ: "/assets/tokens/qqqb.png",
  SPCXB: "/assets/tokens/spcxb.png",
  SPCX: "/assets/tokens/spcxb.png",
  GOOGLB: "/assets/tokens/googlb.png",
};

for (const stock of catalog.stocks) {
  const src = TOKEN_IMAGES[stock.id] ?? `/assets/tokens/${stock.id.toLowerCase()}.png`;
  TOKEN_IMAGES[stock.id] = src;
  TOKEN_IMAGES[stock.ticker] = src;
  TOKEN_IMAGES[stock.ticker.replace(".", "")] = src;
}

function tokenImage(symbol: string) {
  const key = symbol.trim().toUpperCase();
  return TOKEN_IMAGES[key] ?? TOKEN_IMAGES[key.replace(".", "")];
}

export default function TokenIcon({
  symbol,
  size = 32,
  className,
}: {
  symbol: string;
  size?: number;
  className?: string;
}) {
  const src = tokenImage(symbol);
  if (src) {
    return (
      <Image
        className={className}
        src={src}
        alt=""
        width={size}
        height={size}
        unoptimized
        style={{ borderRadius: "50%", flexShrink: 0 }}
      />
    );
  }
  const label = symbol.replace(".", "").slice(0, 2).toUpperCase();
  return (
    <span
      aria-hidden="true"
      className={className}
      style={{
        width: size,
        height: size,
        display: "inline-grid",
        placeItems: "center",
        flexShrink: 0,
        borderRadius: "50%",
        background: "var(--sheet)",
        color: "var(--blue)",
        border: "1px solid var(--rule-strong)",
        fontSize: Math.max(10, Math.round(size * 0.34)),
        fontWeight: 700,
        letterSpacing: "-0.04em",
      }}
    >
      {label}
    </span>
  );
}
