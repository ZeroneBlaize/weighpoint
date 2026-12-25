import type { DecisionWorkspace } from './decisionEngine';

export interface DecisionPreset {
  id: string;
  label: string;
  workspace: DecisionWorkspace;
}

export const DECISION_PRESETS: DecisionPreset[] = [
  {
    id: 'primary-db',
    label: 'Primary Database Architecture',
    workspace: {
      version: '1.0',
      adrNumber: '001',
      title: 'Select Primary Operational Database for Core Ledger',
      status: 'Proposed',
      context:
        'Our core billing and workflow ledger needs strong ACID guarantees, predictable p99 latency under 25k RPS, and low operational overhead for a 4-person platform team over the next 24 months.',
      criteria: [
        { id: 'ops', name: 'Ops Simplicity', weight: 30, rationale: 'Small platform team without dedicated DBAs' },
        { id: 'scale', name: 'Write Scaling', weight: 28, rationale: 'Multi-region peak webhook bursts' },
        { id: 'query', name: 'SQL & Join Power', weight: 22, rationale: 'Billing reconciliation & audit exports' },
        { id: 'cost', name: 'Cost Predictability', weight: 20, rationale: 'Avoid surprise read/write unit spikes' },
      ],
      options: [
        {
          id: 'pg',
          name: 'PostgreSQL (Managed)',
          summary: 'ACID relational baseline with partitioning & pgvector/JSONB.',
          scores: { ops: 9, scale: 6, query: 10, cost: 8 },
        },
        {
          id: 'ddb',
          name: 'DynamoDB',
          summary: 'Serverless single-digit ms key-value store with global tables.',
          scores: { ops: 8, scale: 10, query: 4, cost: 7 },
        },
        {
          id: 'crdb',
          name: 'CockroachDB',
          summary: 'Distributed Postgres-compatible SQL with Raft consensus.',
          scores: { ops: 6, scale: 9, query: 8, cost: 5 },
        },
      ],
      preMortem: [
        {
          id: 'pm-1',
          failureMode: 'Write IOPS saturation during end-of-month invoice batching',
          signal: 'p99 write latency > 120ms for 3 consecutive business days',
          mitigation: 'Partition hot ledger tables by month and buffer webhook writes via queue',
          severity: 'high',
        },
        {
          id: 'pm-2',
          failureMode: 'Multi-region failover exceeds 60s RPO/RTO SLA',
          signal: 'Quarterly chaos drill failover takes > 45s',
          mitigation: 'Pre-warm standby read replica with automated connection pool switchover',
          severity: 'medium',
        },
      ],
    },
  },
  {
    id: 'ci-runner',
    label: 'CI/CD Runner Fleet Strategy',
    workspace: {
      version: '1.0',
      adrNumber: '002',
      title: 'Monorepo CI Runner & Cache Infrastructure',
      status: 'Proposed',
      context:
        'PR feedback loops crossed 22 minutes across 140 daily pull requests. We need sub-7-minute median CI runs while keeping security isolation and monthly spend under budget.',
      criteria: [
        { id: 'speed', name: 'Build Speed & Cache', weight: 35, rationale: 'Target <7 min median PR turnaround' },
        { id: 'sec', name: 'Ephemeral Isolation', weight: 25, rationale: 'SOC 2 requires clean single-job VMs' },
        { id: 'maint', name: 'Maintenance Overhead', weight: 20, rationale: 'Avoid full-time infra babysitting' },
        { id: 'spend', name: 'Monthly Spend', weight: 20, rationale: 'Keep fleet cost predictable as team grows' },
      ],
      options: [
        {
          id: 'gha',
          name: 'GitHub Larger Runners',
          summary: 'Zero-ops managed 16-core runners native to GitHub Actions.',
          scores: { speed: 8, sec: 9, maint: 10, spend: 6 },
        },
        {
          id: 'bk',
          name: 'Buildkite + Ephemeral AWS',
          summary: 'Hybrid control plane with spot EC2 autoscaling & NVMe caches.',
          scores: { speed: 10, sec: 9, maint: 6, spend: 9 },
        },
        {
          id: 'self',
          name: 'Self-Hosted ARC on EKS',
          summary: 'Kubernetes Actions Runner Controller on internal cluster.',
          scores: { speed: 8, sec: 7, maint: 4, spend: 9 },
        },
      ],
      preMortem: [
        {
          id: 'pm-ci-1',
          failureMode: 'Managed minute costs triple after adding Playwright visual regression suite',
          signal: 'Monthly Actions bill crosses $3,500 threshold',
          mitigation: 'Move heavy E2E shards onto ephemeral spot runners while keeping fast lint/unit managed',
          severity: 'high',
        },
      ],
    },
  },
];
