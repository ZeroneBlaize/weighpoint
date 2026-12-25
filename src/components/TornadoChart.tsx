import type { SensitivityReport } from '../lib/decisionEngine';

interface TornadoChartProps {
  report: SensitivityReport;
}

export function TornadoChart({ report }: TornadoChartProps) {
  if (report.ranked.length < 2 || report.sensitivities.length === 0) {
    return (
      <p className="muted-note">
        Add at least two options and one weighted criterion to compute rank-reversal sensitivity.
      </p>
    );
  }

  const leader = report.ranked[0].option.name;
  const runnerUp = report.ranked[1].option.name;
  const maxAbsMargin = Math.max(
    0.5,
    report.margin * 1.4,
    ...report.sensitivities.flatMap((s) => [Math.abs(s.marginLow), Math.abs(s.marginHigh)]),
  );

  const rowH = 54;
  const topPad = 28;
  const width = 620;
  const labelW = 165;
  const chartLeft = labelW + 12;
  const chartRight = width - 20;
  const chartW = chartRight - chartLeft;
  const totalH = topPad + report.sensitivities.length * rowH + 24;

  // Map margin in [-maxAbsMargin, +maxAbsMargin] onto [chartLeft, chartRight]
  const toX = (m: number) => chartLeft + ((m + maxAbsMargin) / (2 * maxAbsMargin)) * chartW;
  const zeroX = toX(0);
  const baseX = toX(report.margin);

  return (
    <div className="tornado-wrap">
      <p className="muted-note" style={{ marginTop: 0, marginBottom: 10 }}>
        Margin sweep of <strong>{leader}</strong> minus <strong>{runnerUp}</strong> when each criterion
        weight shifts &minus;50% to +50%. Bars crossing <code>0.00</code> trigger a rank reversal.
      </p>
      <svg
        viewBox={`0 0 ${width} ${totalH}`}
        className="tornado-svg"
        role="img"
        aria-label="Rank reversal sensitivity tornado chart"
      >
        {/* Zero line (rank flip boundary) */}
        <line
          x1={zeroX}
          y1={topPad - 10}
          x2={zeroX}
          y2={totalH - 12}
          stroke="var(--danger)"
          strokeWidth={1.5}
          strokeDasharray="4 4"
        />
        <text x={zeroX} y={13} textAnchor="middle" fontSize="10.5" fill="var(--danger)" fontFamily="var(--mono)">
          Flip (0.00)
        </text>

        {/* Current baseline margin line */}
        <line
          x1={baseX}
          y1={topPad - 10}
          x2={baseX}
          y2={totalH - 12}
          stroke="var(--ink)"
          strokeWidth={1.5}
        />
        <text x={baseX} y={13} textAnchor="middle" fontSize="10.5" fill="var(--ink)" fontFamily="var(--mono)">
          Now (+{report.margin.toFixed(2)})
        </text>

        {report.sensitivities.map((s, idx) => {
          const y = topPad + idx * rowH;
          const xLow = toX(Math.min(s.marginLow, s.marginHigh));
          const xHigh = toX(Math.max(s.marginLow, s.marginHigh));
          const barW = Math.max(4, xHigh - xLow);
          const crossesZero = Math.min(s.marginLow, s.marginHigh) <= 0;

          return (
            <g key={s.criterionId}>
              <text
                x={labelW}
                y={y + 18}
                textAnchor="end"
                fontSize="12"
                fontWeight="600"
                fill="var(--ink)"
              >
                {s.criterionName.slice(0, 22)}
              </text>
              <text
                x={labelW}
                y={y + 34}
                textAnchor="end"
                fontSize="10.5"
                fill="var(--ink-muted)"
                fontFamily="var(--mono)"
              >
                {s.flipDeltaPct !== null
                  ? `Flip: ${s.flipDeltaPct > 0 ? '+' : ''}${s.flipDeltaPct}%`
                  : 'No single-axis flip'}
              </text>

              <rect
                x={chartLeft}
                y={y + 8}
                width={chartW}
                height={20}
                rx={4}
                fill="var(--surface-alt)"
              />

              <rect
                x={xLow}
                y={y + 8}
                width={barW}
                height={20}
                rx={4}
                fill={crossesZero ? 'var(--danger)' : 'var(--ink)'}
                fillOpacity={crossesZero ? 0.8 : 0.85}
              />

              <circle cx={baseX} cy={y + 18} r={3.5} fill="var(--surface)" stroke="var(--ink)" strokeWidth={1.5} />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
