import { describe, expect, it } from 'vitest';
import {
  analyzeDecision,
  compareReviewerWorkspaces,
  decodeWorkspaceFromHash,
  encodeWorkspaceToHash,
  evaluateWeightedScore,
  generateAdrMarkdown,
  type DecisionWorkspace,
} from '../decisionEngine';

const SAMPLE_WS: DecisionWorkspace = {
  version: '1.0',
  adrNumber: '001',
  title: 'Primary Operational Database',
  status: 'Proposed',
  context: 'Need ACID transactions plus predictable write scaling under 20k RPS.',
  criteria: [
    { id: 'ops', name: 'Ops Simplicity', weight: 30, rationale: 'Small platform team' },
    { id: 'scale', name: 'Write Scaling', weight: 25, rationale: 'Multi-region burst traffic' },
    { id: 'query', name: 'Ad-hoc SQL', weight: 25, rationale: 'Product analytics & joins' },
    { id: 'cost', name: 'Predictable Cost', weight: 20, rationale: 'Tight seed-stage burn' },
  ],
  options: [
    {
      id: 'pg',
      name: 'PostgreSQL',
      summary: 'Managed relational baseline with extensions.',
      scores: { ops: 9, scale: 6, query: 10, cost: 8 },
    },
    {
      id: 'ddb',
      name: 'DynamoDB',
      summary: 'Serverless key-value store with single-digit ms latency.',
      scores: { ops: 8, scale: 10, query: 4, cost: 7 },
    },
  ],
  preMortem: [
    {
      id: 'r1',
      failureMode: 'Write IOPS saturation during peak batch ingest',
      signal: 'p99 write latency exceeds 120ms for 3 consecutive days',
      mitigation: 'Partition hot ledger tables and move event logs to queue-buffered writes',
      severity: 'high',
    },
  ],
};

describe('weighpoint analytical sensitivity engine', () => {
  it('ranks options accurately and solves the exact rank-reversal flip weight', () => {
    const report = analyzeDecision(SAMPLE_WS);
    expect(report.ranked[0].option.id).toBe('pg');
    expect(report.ranked[1].option.id).toBe('ddb');
    expect(report.margin).toBeGreaterThan(0);

    // Verify exact analytical flip weight on Write Scaling (the criterion where DynamoDB beats Postgres)
    const scaleSens = report.sensitivities.find((s) => s.criterionId === 'scale');
    expect(scaleSens?.flipWeight).not.toBeNull();
    const flipW = scaleSens!.flipWeight!;
    const pgAtFlip = evaluateWeightedScore(SAMPLE_WS.options[0], SAMPLE_WS.criteria, {
      id: 'scale',
      weight: flipW,
    });
    const ddbAtFlip = evaluateWeightedScore(SAMPLE_WS.options[1], SAMPLE_WS.criteria, {
      id: 'scale',
      weight: flipW,
    });
    expect(Math.abs(pgAtFlip - ddbAtFlip)).toBeLessThan(0.02);
  });

  it('generates clean ADR-001 Markdown containing scores, sensitivity audit, and pre-mortem table', () => {
    const report = analyzeDecision(SAMPLE_WS);
    const md = generateAdrMarkdown(SAMPLE_WS, report);
    expect(md).toContain('# ADR-001: Primary Operational Database');
    expect(md).toContain('## Rank-Reversal Sensitivity Audit');
    expect(md).toContain('## Pre-Mortem Failure Modes & Revisit Triggers');
    expect(md).toContain('PostgreSQL');
    expect(md).toContain('Write IOPS saturation');
  });

  it('round-trips zero-backend URL #state hash, tracks weight-lock governance, and detects peer disagreements >= 3', () => {
    const locked: DecisionWorkspace = {
      ...SAMPLE_WS,
      weightsLockedAt: '2026-12-25 10:00 UTC',
      weightsEditedAfterLock: false,
    };
    const hash = encodeWorkspaceToHash(locked);
    expect(hash.startsWith('#state=')).toBe(true);
    const decoded = decodeWorkspaceFromHash(hash);
    expect(decoded?.title).toBe(locked.title);
    expect(decoded?.weightsLockedAt).toBe('2026-12-25 10:00 UTC');

    const md = generateAdrMarkdown(locked, analyzeDecision(locked));
    expect(md).toContain('Frozen before scoring (2026-12-25 10:00 UTC)');

    const peer: DecisionWorkspace = structuredClone(SAMPLE_WS);
    peer.options[0].scores.scale = 10; // Primary had 6 -> delta 4 >= 3
    const diffs = compareReviewerWorkspaces(SAMPLE_WS, peer, 3);
    expect(diffs).toHaveLength(1);
    expect(diffs[0].criterionName).toBe('Write Scaling');
    expect(diffs[0].delta).toBe(4);
  });
});
