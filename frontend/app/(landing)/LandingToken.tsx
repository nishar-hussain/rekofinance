import Image from "next/image";

const TOKEN_IMAGES = {
  TSLAB: "/assets/tokens/tslab.png",
  NVDAB: "/assets/tokens/nvdab.png",
  QQQB: "/assets/tokens/qqqb.png",
  SPCXB: "/assets/tokens/spcxb.png",
  GOOGLB: "/assets/tokens/googlb.png",
  USDT: "/assets/tokens/usdt.png",
} as const;

export default function LandingToken({
  symbol,
  size = 36,
}: {
  symbol: keyof typeof TOKEN_IMAGES;
  size?: number;
}) {
  return (
    <Image
      className="ll-token"
      src={TOKEN_IMAGES[symbol]}
      alt=""
      width={size}
      height={size}
      unoptimized
    />
  );
}
