export default function PositionChart({
  collateral,
  limit,
  debt,
}: {
  collateral: number;
  limit: number;
  debt: number;
}) {
  const max = Math.max(collateral, 1);
  const rows = [
    { label: "Collateral", value: collateral, tone: "stock" },
    { label: "Borrow limit", value: limit, tone: "limit" },
    { label: "Debt", value: debt, tone: "debt" },
  ];

  return (
    <div className="ll-position-chart" aria-hidden="true">
      {rows.map((row) => (
        <div key={row.label} className="ll-position-row">
          <span>{row.label}</span>
          <i className={`ll-bar ll-bar-${row.tone}`} style={{ width: `${Math.max((row.value / max) * 100, row.value > 0 ? 6 : 0)}%` }} />
          <em>${row.value.toFixed(0)}</em>
        </div>
      ))}
    </div>
  );
}
