import TokenIcon from "../components/TokenIcon";

export default function LandingToken({
  symbol,
  size = 36,
}: {
  symbol: string;
  size?: number;
}) {
  return <TokenIcon className="ll-token" symbol={symbol} size={size} />;
}
