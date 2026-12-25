export interface Criterion {
  id: string;
  name: string;
  weight: number;
  rationale: string;
}

export interface DecisionOption {
  id: string;
  name: string;
  summary: string;
  scores: Record<string, number>;
}

export interface PreMortemRisk {
  id: string;
  failureMode: string;
  signal: string;
  mitigation: string;
  severity: 'high' | 'medium' | 'low';
}

export interface DecisionWorkspace {
  version: '1.0';
  adrNumber: string;
  title: string;
  status: 'Proposed' | 'Accepted' | 'Superseded';
  context: string;
  criteria: Criterion[];
  options: DecisionOption[];
  preMortem: PreMortemRisk[];
}

export interface RankedOption {
  option: DecisionOption;
  weightedScore: number;
  rank: number;
}

export interface CriterionSensitivity {
  criterionId: string;
  criterionName: string;
  currentWeight: number;
  normalizedPct: number;
  leaderScore: number;
  runnerUpScore: number;
  scoreAdvantage: number; // leader - runnerUp on this criterion
  marginLow: number; // margin when this weight is halved (0.5x)
  marginHigh: number; // margin when this weight is raised (+50%, 1.5x)
  flipWeight: number | null; // exact raw weight >= 0 where runnerUp ties/beats leader
  flipDeltaPct: number | null; // % relative weight change needed to flip #1 <-> #2
  canFlipInRange: boolean; // flips within +/- 100% weight adjustment
}

export interface SensitivityReport {
  ranked: RankedOption[];
  margin: number;
  totalWeight: number;
  fragility: 'ROBUST' | 'MODERATE' | 'FRAGILE';
  mostSensitiveCriterion: string | null;
  minFlipDeltaPct: number | null;
  sensitivities: CriterionSensitivity[];
}

export function evaluateWeightedScore(
  option: DecisionOption,
  criteria: Criterion[],
  override?: { id: string; weight: number },
): number {
  let num = 0;
  let den = 0;
  for (const c of criteria) {
    const w = override && override.id === c.id ? Math.max(0, override.weight) : Math.max(0, c.weight);
    const s = option.scores[c.id] ?? 0;
    num += w * s;
    den += w;
  }
  return den > 0 ? num / den : 0;
}

export function analyzeDecision(ws: DecisionWorkspace): SensitivityReport {
  const totalWeight = ws.criteria.reduce((sum, c) => sum + Math.max(0, c.weight), 0);

  const ranked: RankedOption[] = ws.options
    .map((option) => ({
      option,
      weightedScore: evaluateWeightedScore(option, ws.criteria),
      rank: 1,
    }))
    .sort((a, b) => b.weightedScore - a.weightedScore || a.option.name.localeCompare(b.option.name))
    .map((entry, idx) => ({ ...entry, rank: idx + 1 }));

  if (ranked.length < 2 || totalWeight <= 0) {
    return {
      ranked,
      margin: 0,
      totalWeight,
      fragility: 'ROBUST',
      mostSensitiveCriterion: null,
      minFlipDeltaPct: null,
      sensitivities: [],
    };
  }

  const leader = ranked[0];
  const runnerUp = ranked[1];
  const margin = leader.weightedScore - runnerUp.weightedScore;

  // Let W = totalWeight, M = sum_i w_i * (s1_i - s2_i) >= 0.
  // Changing criterion k's weight by dw shifts unnormalized margin by dw * (s1_k - s2_k).
  // Rank flips when M + dw * diff_k = 0  =>  dw = -M / diff_k  =>  w_k_flip = w_k - M / diff_k.
  const unnormMargin = ws.criteria.reduce((sum, c) => {
    const w = Math.max(0, c.weight);
    const diff = (leader.option.scores[c.id] ?? 0) - (runnerUp.option.scores[c.id] ?? 0);
    return sum + w * diff;
  }, 0);

  const sensitivities: CriterionSensitivity[] = ws.criteria.map((c) => {
    const w = Math.max(0, c.weight);
    const s1 = leader.option.scores[c.id] ?? 0;
    const s2 = runnerUp.option.scores[c.id] ?? 0;
    const diff = s1 - s2;

    const mLow =
      evaluateWeightedScore(leader.option, ws.criteria, { id: c.id, weight: w * 0.5 }) -
      evaluateWeightedScore(runnerUp.option, ws.criteria, { id: c.id, weight: w * 0.5 });
    const mHigh =
      evaluateWeightedScore(leader.option, ws.criteria, { id: c.id, weight: w * 1.5 }) -
      evaluateWeightedScore(runnerUp.option, ws.criteria, { id: c.id, weight: w * 1.5 });

    let flipWeight: number | null = null;
    let flipDeltaPct: number | null = null;
    if (Math.abs(diff) > 1e-9 && unnormMargin > 1e-9) {
      const candidate = w - unnormMargin / diff;
      if (candidate >= 0) {
        flipWeight = Number(candidate.toFixed(2));
        if (w > 0) {
          flipDeltaPct = Number((((candidate - w) / w) * 100).toFixed(1));
        }
      }
    } else if (unnormMargin <= 1e-9) {
      flipWeight = w;
      flipDeltaPct = 0;
    }

    return {
      criterionId: c.id,
      criterionName: c.name,
      currentWeight: w,
      normalizedPct: Number(((w / totalWeight) * 100).toFixed(1)),
      leaderScore: s1,
      runnerUpScore: s2,
      scoreAdvantage: Number(diff.toFixed(1)),
      marginLow: Number(mLow.toFixed(3)),
      marginHigh: Number(mHigh.toFixed(3)),
      flipWeight,
      flipDeltaPct,
      canFlipInRange: flipDeltaPct !== null && Math.abs(flipDeltaPct) <= 100,
    };
  });

  // Sort tornado by largest absolute margin swing first
  sensitivities.sort(
    (a, b) => Math.abs(b.marginHigh - b.marginLow) - Math.abs(a.marginHigh - a.marginLow),
  );

  const flipCandidates = sensitivities.filter((s) => s.flipDeltaPct !== null);
  flipCandidates.sort((a, b) => Math.abs(a.flipDeltaPct!) - Math.abs(b.flipDeltaPct!));

  const mostSensitive = flipCandidates[0] ?? null;
  const minFlipDeltaPct = mostSensitive ? Math.abs(mostSensitive.flipDeltaPct!) : null;

  let fragility: 'ROBUST' | 'MODERATE' | 'FRAGILE' = 'ROBUST';
  if (minFlipDeltaPct !== null && minFlipDeltaPct <= 35) {
    fragility = 'FRAGILE';
  } else if (minFlipDeltaPct !== null && minFlipDeltaPct <= 75) {
    fragility = 'MODERATE';
  }

  return {
    ranked,
    margin: Number(margin.toFixed(3)),
    totalWeight,
    fragility,
    mostSensitiveCriterion: mostSensitive ? mostSensitive.criterionName : null,
    minFlipDeltaPct,
    sensitivities,
  };
}

export function slugifyTitle(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'architecture-decision'
  );
}

export function generateAdrMarkdown(ws: DecisionWorkspace, report: SensitivityReport): string {
  const winner = report.ranked[0];
  const runnerUp = report.ranked[1];
  const dateStr = new Date().toISOString().slice(0, 10);

  const lines: string[] = [
    `# ADR-${ws.adrNumber}: ${ws.title}`,
    '',
    `- **Status:** ${ws.status}`,
    `- **Date:** ${dateStr}`,
    `- **Recommended Option:** ${winner ? `**${winner.option.name}** (${winner.weightedScore.toFixed(2)} / 10)` : 'N/A'}`,
    `- **Decision Robustness:** \`${report.fragility}\`${
      runnerUp ? ` (margin over ${runnerUp.option.name}: +${report.margin.toFixed(2)} pts)` : ''
    }`,
    '',
    '## Context & Problem Statement',
    '',
    ws.context.trim() || 'Document the engineering context and constraints driving this decision.',
    '',
    '## Decision Drivers (Weighted Criteria)',
    '',
    '| Criterion | Weight | Share | Rationale |',
    '| :--- | :---: | :---: | :--- |',
    ...ws.criteria.map((c) => {
      const pct = report.totalWeight > 0 ? ((c.weight / report.totalWeight) * 100).toFixed(1) : '0.0';
      return `| ${c.name} | ${c.weight} | ${pct}% | ${c.rationale || '—'} |`;
    }),
    '',
    '## Options Ranked',
    '',
    `| Rank | Option | Weighted Score | ${ws.criteria.map((c) => c.name).join(' | ')} |`,
    `| :---: | :--- | :---: | ${ws.criteria.map(() => ':---:').join(' | ')} |`,
    ...report.ranked.map(
      (r) =>
        `| #${r.rank} | **${r.option.name}** | **${r.weightedScore.toFixed(2)}** | ${ws.criteria
          .map((c) => String(r.option.scores[c.id] ?? 0))
          .join(' | ')} |`,
    ),
    '',
    '## Rank-Reversal Sensitivity Audit',
    '',
  ];

  if (report.mostSensitiveCriterion && report.minFlipDeltaPct !== null && runnerUp && winner) {
    lines.push(
      `- **Highest-leverage driver:** **${report.mostSensitiveCriterion}** — a **${report.minFlipDeltaPct.toFixed(1)}%** shift in its weight causes **${runnerUp.option.name}** to overtake **${winner.option.name}**.`,
    );
  } else {
    lines.push(
      '- **No single-criterion rank reversal exists:** the winning option dominates or maintains its lead across all non-negative single-weight perturbations.',
    );
  }

  lines.push('');
  lines.push('| Criterion | Leader vs. Runner-Up | Flip Threshold |');
  lines.push('| :--- | :---: | :--- |');
  for (const s of report.sensitivities) {
    const flipLabel =
      s.flipWeight !== null && s.flipDeltaPct !== null
        ? `Weight -> ${s.flipWeight} (${s.flipDeltaPct > 0 ? '+' : ''}${s.flipDeltaPct}%)`
        : 'No single-axis flip';
    lines.push(`| ${s.criterionName} | ${s.leaderScore} vs. ${s.runnerUpScore} | ${flipLabel} |`);
  }

  lines.push('', '## Pre-Mortem Failure Modes & Revisit Triggers', '');
  if (ws.preMortem.length === 0) {
    lines.push('- No pre-mortem failure modes recorded yet.');
  } else {
    lines.push('| Severity | Failure Mode | 90-Day Warning Signal | Mitigation |');
    lines.push('| :---: | :--- | :--- | :--- |');
    for (const r of ws.preMortem) {
      lines.push(`| \`${r.severity.toUpperCase()}\` | ${r.failureMode} | ${r.signal} | ${r.mitigation} |`);
    }
  }

  lines.push(
    '',
    '---',
    '_Generated locally with [weighpoint](https://zeroneblaize.github.io/weighpoint/) — zero cloud storage._',
    '',
  );

  return lines.join('\n');
}
