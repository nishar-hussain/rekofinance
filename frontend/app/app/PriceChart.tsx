export default function PriceChart({
  values,
  changeBps,
  width = 88,
  height = 28,
  label,
}: {
  values: readonly number[];
  changeBps: number;
  width?: number;
  height?: number;
  label: string;
}) {
  const up = changeBps > 0;
  const down = changeBps < 0;
  const color = up ? "var(--up)" : down ? "var(--down)" : "var(--blue)";
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(max - min, max * 0.004, 0.01);
  const coords = values.map((value, index) => {
    const x = values.length === 1 ? width / 2 : (index / (values.length - 1)) * width;
    const y = height - 3 - ((value - min) / span) * (height - 6);
    return [x, y] as const;
  });
  const line = coords.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const area = `0,${height} ${line} ${width},${height}`;
  return (
    <svg className="price-chart" viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="img" aria-label={label}>
      <polygon points={area} fill={color} opacity="0.12" />
      <polyline fill="none" stroke={color} strokeWidth={height > 40 ? 2 : 1.6} strokeLinejoin="round" strokeLinecap="round" points={line} />
    </svg>
  );
}
