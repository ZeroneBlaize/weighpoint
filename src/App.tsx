import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  Check,
  Copy,
  Download,
  FileJson,
  FileText,
  Link2,
  Lock,
  Moon,
  Plus,
  Printer,
  Scale,
  Sun,
  Trash2,
  Unlock,
  Upload,
  Users,
} from 'lucide-react';
import { TornadoChart } from './components/TornadoChart';
import {
  analyzeDecision,
  compareReviewerWorkspaces,
  decodeWorkspaceFromHash,
  encodeWorkspaceToHash,
  generateAdrMarkdown,
  slugifyTitle,
  type DecisionWorkspace,
  type PreMortemRisk,
  type ReviewerDisagreement,
} from './lib/decisionEngine';
import { DECISION_PRESETS } from './lib/presets';

type ActiveTab = 'matrix' | 'premortem' | 'adr';

function downloadText(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const ADR_STORE_KEY = 'weighpoint_adrs_v1';

interface SavedAdrEntry {
  id: string;
  savedAt: string;
  workspace: DecisionWorkspace;
}

function loadAdrHistory(): SavedAdrEntry[] {
  try {
    const raw = localStorage.getItem(ADR_STORE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedAdrEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [activeTab, setActiveTab] = useState<ActiveTab>('matrix');
  const [presetId, setPresetId] = useState<string>(DECISION_PRESETS[0].id);
  const [ws, setWs] = useState<DecisionWorkspace>(() => {
    const fromHash =
      typeof window !== 'undefined' ? decodeWorkspaceFromHash(window.location.hash) : null;
    return fromHash ?? structuredClone(DECISION_PRESETS[0].workspace);
  });
  const [copied, setCopied] = useState(false);
  const [sharedCopied, setSharedCopied] = useState(false);
  const [statusNote, setStatusNote] = useState('');
  const [peerLabel, setPeerLabel] = useState<string>('');
  const [disagreements, setDisagreements] = useState<ReviewerDisagreement[]>([]);
  const [savedAdrs, setSavedAdrs] = useState<SavedAdrEntry[]>(() => loadAdrHistory());
  const importRef = useRef<HTMLInputElement | null>(null);
  const peerRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(ADR_STORE_KEY, JSON.stringify(savedAdrs));
    } catch {
      // ignore storage errors
    }
  }, [savedAdrs]);

  const report = useMemo(() => analyzeDecision(ws), [ws]);
  const adrMarkdown = useMemo(() => generateAdrMarkdown(ws, report), [ws, report]);

  const loadPreset = (id: string) => {
    const found = DECISION_PRESETS.find((p) => p.id === id);
    if (!found) return;
    setPresetId(id);
    setWs(structuredClone(found.workspace));
    setStatusNote('');
  };

  const updateCriterionWeight = (id: string, raw: string) => {
    if (ws.weightsLockedAt && !ws.weightsEditedAfterLock) return;
    const val = Math.max(0, Math.min(100, Number.parseFloat(raw) || 0));
    setWs((prev) => ({
      ...prev,
      criteria: prev.criteria.map((c) => (c.id === id ? { ...c, weight: val } : c)),
    }));
  };

  const toggleWeightLock = () => {
    setWs((prev) => {
      if (!prev.weightsLockedAt) {
        return {
          ...prev,
          weightsLockedAt: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC',
          weightsEditedAfterLock: false,
        };
      }
      if (!prev.weightsEditedAfterLock) {
        return {
          ...prev,
          weightsEditedAfterLock: true,
        };
      }
      return {
        ...prev,
        weightsLockedAt: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC',
        weightsEditedAfterLock: false,
      };
    });
  };

  const weightsFrozen = Boolean(ws.weightsLockedAt && !ws.weightsEditedAfterLock);

  const updateOptionMeta = (id: string, patch: { name?: string; summary?: string }) => {
    setWs((prev) => ({
      ...prev,
      options: prev.options.map((o) => (o.id === id ? { ...o, ...patch } : o)),
    }));
  };

  const removeOption = (id: string) => {
    setWs((prev) => {
      if (prev.options.length <= 2) return prev;
      return {
        ...prev,
        options: prev.options.filter((o) => o.id !== id),
      };
    });
  };

  const handleCopyShareUrl = async () => {
    const hash = encodeWorkspaceToHash(ws);
    window.history.replaceState(null, '', hash);
    const fullUrl = `${window.location.origin}${window.location.pathname}${hash}`;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setSharedCopied(true);
      setStatusNote('Copied zero-backend shareable URL to clipboard.');
      window.setTimeout(() => setSharedCopied(false), 1800);
    } catch {
      setStatusNote('Updated browser address bar with shareable #state URL.');
    }
  };

  const handleSaveAdrLocally = () => {
    const entryId = `adr-${ws.adrNumber}-${slugifyTitle(ws.title)}`;
    const entry: SavedAdrEntry = {
      id: entryId,
      savedAt: new Date().toISOString().slice(0, 10),
      workspace: structuredClone(ws),
    };
    setSavedAdrs((prev) => [entry, ...prev.filter((a) => a.id !== entryId)].slice(0, 25));
    setStatusNote(`Saved ADR-${ws.adrNumber} to local browser workspace history.`);
  };

  const handleNewBlankAdr = () => {
    const nextNum = String(savedAdrs.length + 3).padStart(3, '0');
    setPresetId('custom');
    setWs({
      version: '1.0',
      adrNumber: nextNum,
      title: 'New Architecture Decision',
      status: 'Proposed',
      context: '',
      criteria: [
        { id: 'c1', name: 'Reliability', weight: 40, rationale: '' },
        { id: 'c2', name: 'Delivery Speed', weight: 30, rationale: '' },
        { id: 'c3', name: 'Total Cost', weight: 30, rationale: '' },
      ],
      options: [
        { id: 'o1', name: 'Option A', summary: '', scores: { c1: 8, c2: 7, c3: 7 } },
        { id: 'o2', name: 'Option B', summary: '', scores: { c1: 7, c2: 9, c3: 6 } },
      ],
      preMortem: [],
    });
    setStatusNote(`Started new ADR-${nextNum}.`);
  };

  const handlePeerCompare = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const peer = JSON.parse(String(reader.result)) as DecisionWorkspace;
        if (peer.version === '1.0' && Array.isArray(peer.options)) {
          const diffs = compareReviewerWorkspaces(ws, peer, 3);
          setPeerLabel(file.name);
          setDisagreements(diffs);
          setStatusNote(
            diffs.length > 0
              ? `Compared against ${file.name}: found ${diffs.length} high-disagreement score(s) (>= 3 pts).`
              : `Compared against ${file.name}: full reviewer consensus (all deltas < 3 pts).`,
          );
        }
      } catch {
        setStatusNote('Could not parse peer reviewer JSON file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const updateCriterionName = (id: string, name: string) => {
    setWs((prev) => ({
      ...prev,
      criteria: prev.criteria.map((c) => (c.id === id ? { ...c, name } : c)),
    }));
  };

  const updateOptionScore = (optionId: string, criterionId: string, raw: string) => {
    const val = Math.max(0, Math.min(10, Number.parseFloat(raw) || 0));
    setWs((prev) => ({
      ...prev,
      options: prev.options.map((o) =>
        o.id === optionId ? { ...o, scores: { ...o.scores, [criterionId]: val } } : o,
      ),
    }));
  };

  const addCriterion = () => {
    const id = `crit-${Date.now()}`;
    setWs((prev) => ({
      ...prev,
      criteria: [...prev.criteria, { id, name: 'New Criterion', weight: 15, rationale: '' }],
      options: prev.options.map((o) => ({ ...o, scores: { ...o.scores, [id]: 7 } })),
    }));
  };

  const removeCriterion = (id: string) => {
    setWs((prev) => {
      if (prev.criteria.length <= 1) return prev;
      return {
        ...prev,
        criteria: prev.criteria.filter((c) => c.id !== id),
      };
    });
  };

  const addOption = () => {
    const id = `opt-${Date.now()}`;
    const defaultScores: Record<string, number> = {};
    for (const c of ws.criteria) defaultScores[c.id] = 7;
    setWs((prev) => ({
      ...prev,
      options: [
        ...prev.options,
        { id, name: `Option ${prev.options.length + 1}`, summary: '', scores: defaultScores },
      ],
    }));
  };

  const addRisk = () => {
    const id = `pm-${Date.now()}`;
    setWs((prev) => ({
      ...prev,
      preMortem: [
        ...prev.preMortem,
        {
          id,
          failureMode: '',
          signal: '',
          mitigation: '',
          severity: 'medium',
        },
      ],
    }));
  };

  const updateRisk = (id: string, patch: Partial<PreMortemRisk>) => {
    setWs((prev) => ({
      ...prev,
      preMortem: prev.preMortem.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }));
  };

  const removeRisk = (id: string) => {
    setWs((prev) => ({
      ...prev,
      preMortem: prev.preMortem.filter((r) => r.id !== id),
    }));
  };

  const handleImport = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as DecisionWorkspace;
        if (parsed.version === '1.0' && Array.isArray(parsed.criteria) && Array.isArray(parsed.options)) {
          setWs(parsed);
          setPresetId('custom');
          setStatusNote(`Loaded snapshot ${file.name}`);
        } else {
          setStatusNote('Invalid .weighpoint.json snapshot.');
        }
      } catch {
        setStatusNote('Could not parse JSON snapshot.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const copyAdr = async () => {
    try {
      await navigator.clipboard.writeText(adrMarkdown);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  const winner = report.ranked[0];
  const fragilityClass =
    report.fragility === 'ROBUST'
      ? 'badge-robust'
      : report.fragility === 'MODERATE'
        ? 'badge-moderate'
        : 'badge-fragile';

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <div className="brand-mark" aria-hidden="true">
              WP
            </div>
            <div>
              <div className="brand-title">weighpoint</div>
              <div className="brand-sub">Decision Sensitivity Matrix &amp; Git-Ready ADR Studio</div>
            </div>
          </div>

          <div className="nav-controls">
            <div className="tab-group" role="tablist" aria-label="Decision views">
              <button
                type="button"
                role="tab"
                className="tab-btn"
                aria-selected={activeTab === 'matrix'}
                onClick={() => setActiveTab('matrix')}
              >
                <Scale size={14} />
                Matrix &amp; Sensitivity
              </button>
              <button
                type="button"
                role="tab"
                className="tab-btn"
                aria-selected={activeTab === 'premortem'}
                onClick={() => setActiveTab('premortem')}
              >
                <AlertTriangle size={14} />
                Pre-Mortem ({ws.preMortem.length})
              </button>
              <button
                type="button"
                role="tab"
                className="tab-btn"
                aria-selected={activeTab === 'adr'}
                onClick={() => setActiveTab('adr')}
              >
                <FileText size={14} />
                ADR-{ws.adrNumber}.md
              </button>
            </div>

            <button
              type="button"
              className="icon-btn"
              aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
            >
              {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
            </button>
          </div>
        </div>
      </header>

      <main className="main-wrap">
        <section className="panel">
          <div className="panel-body">
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <div className="btn-group" role="group" aria-label="Decision presets">
                {DECISION_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="preset-pill"
                    aria-pressed={presetId === p.id}
                    onClick={() => loadPreset(p.id)}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <div className="btn-group">
                <button
                  type="button"
                  className="btn-secondary"
                  data-testid="save-adr-local-btn"
                  onClick={handleSaveAdrLocally}
                >
                  <BookmarkPlus size={14} />
                  Save ADR
                </button>
                <button type="button" className="btn-secondary" onClick={handleNewBlankAdr}>
                  <Plus size={14} />
                  New ADR
                </button>
                <button type="button" className="btn-secondary" onClick={() => window.print()}>
                  <Printer size={14} />
                  Print / PDF
                </button>
                <button type="button" className="btn-secondary" onClick={() => void handleCopyShareUrl()}>
                  {sharedCopied ? <Check size={14} /> : <Link2 size={14} />}
                  {sharedCopied ? 'Link Copied' : 'Share URL'}
                </button>
                <button type="button" className="btn-secondary" onClick={() => peerRef.current?.click()}>
                  <Users size={14} />
                  Compare Peer
                </button>
                <button type="button" className="btn-secondary" onClick={() => importRef.current?.click()}>
                  <Upload size={14} />
                  Load JSON
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() =>
                    downloadText(
                      `adr-${ws.adrNumber}-${slugifyTitle(ws.title)}.weighpoint.json`,
                      JSON.stringify(ws, null, 2),
                      'application/json',
                    )
                  }
                >
                  <FileJson size={14} />
                  Save JSON
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() =>
                    downloadText(
                      `ADR-${ws.adrNumber}-${slugifyTitle(ws.title)}.md`,
                      adrMarkdown,
                      'text/markdown;charset=utf-8',
                    )
                  }
                >
                  <Download size={14} />
                  Export ADR.md
                </button>
              </div>
            </div>
            <input ref={importRef} type="file" accept=".json" hidden onChange={handleImport} />
            <input ref={peerRef} type="file" accept=".json" hidden onChange={handlePeerCompare} />
            {savedAdrs.length > 0 && (
              <div className="adr-history-bar" aria-label="Saved local ADRs">
                <span className="muted-note">Local ADR History:</span>
                {savedAdrs.map((item) => (
                  <span key={item.id} className="adr-chip">
                    <button
                      type="button"
                      className="adr-chip-load"
                      onClick={() => {
                        setWs(structuredClone(item.workspace));
                        setPresetId('custom');
                        setStatusNote(`Switched to saved ADR-${item.workspace.adrNumber}.`);
                      }}
                    >
                      ADR-{item.workspace.adrNumber}: {item.workspace.title.slice(0, 26)}
                    </button>
                    <button
                      type="button"
                      className="adr-chip-del"
                      aria-label={`Delete saved ADR-${item.workspace.adrNumber}`}
                      onClick={() => setSavedAdrs((prev) => prev.filter((a) => a.id !== item.id))}
                    >
                      <Trash2 size={11} />
                    </button>
                  </span>
                ))}
              </div>
            )}
            {statusNote && (
              <p className="muted-note" style={{ marginBottom: 0 }}>
                {statusNote}
              </p>
            )}
          </div>
        </section>

        <section className="summary-strip" aria-label="Decision KPIs">
          <div className="kpi-card">
            <div className="kpi-lbl">Recommended #1 Option</div>
            <div className="kpi-val" data-testid="winner-name">
              {winner ? winner.option.name : 'N/A'}
            </div>
          </div>
          <div className="kpi-card">
            <div className="kpi-lbl">Lead Margin (#1 vs #2)</div>
            <div className="kpi-val kpi-mono" data-testid="lead-margin">
              +{report.margin.toFixed(2)} pts
            </div>
          </div>
          <div className="kpi-card">
            <div className="kpi-lbl">Decision Robustness</div>
            <div style={{ marginTop: 6 }}>
              <span className={fragilityClass} data-testid="fragility-rating">
                {report.fragility}
              </span>
            </div>
          </div>
          <div className="kpi-card">
            <div className="kpi-lbl">Smallest Rank-Flip Shift</div>
            <div className="kpi-val kpi-mono" data-testid="min-flip">
              {report.minFlipDeltaPct !== null ? `${report.minFlipDeltaPct.toFixed(1)}%` : 'None'}
            </div>
          </div>
        </section>

        {activeTab === 'matrix' && (
          <div className="two-col">
            <section className="panel">
              <div className="panel-head">
                <h1 className="panel-title">Weighted Criteria &amp; Option Scores (0-10)</h1>
                <div className="btn-group">
                  <button
                    type="button"
                    className={weightsFrozen ? 'btn-primary' : 'btn-secondary'}
                    data-testid="lock-weights-btn"
                    onClick={toggleWeightLock}
                  >
                    {weightsFrozen ? <Lock size={14} /> : <Unlock size={14} />}
                    {weightsFrozen ? 'Weights Frozen' : 'Freeze Weights'}
                  </button>
                  <button type="button" className="btn-secondary" onClick={addCriterion}>
                    <Plus size={14} />
                    Criterion
                  </button>
                  <button type="button" className="btn-secondary" onClick={addOption}>
                    <Plus size={14} />
                    Option
                  </button>
                </div>
              </div>
              <div className="panel-body">
                {weightsFrozen && (
                  <p className="muted-note" style={{ marginTop: 0 }}>
                    Anti-bias mode active: weights frozen at <code>{ws.weightsLockedAt}</code>. Recorded inside
                    exported ADR.
                  </p>
                )}
                <div className="table-scroll">
                  <table className="matrix-table">
                    <thead>
                      <tr>
                        <th>Criterion</th>
                        <th>Weight</th>
                        <th>Share</th>
                        {ws.options.map((o) => (
                          <th key={o.id}>
                            <div className="opt-head-cell">
                              <input
                                type="text"
                                className="opt-name-input"
                                aria-label={`Option name ${o.name}`}
                                value={o.name}
                                onChange={(e) => updateOptionMeta(o.id, { name: e.target.value })}
                              />
                              <button
                                type="button"
                                className="icon-btn tiny-icon"
                                aria-label={`Delete option ${o.name}`}
                                disabled={ws.options.length <= 2}
                                onClick={() => removeOption(o.id)}
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </th>
                        ))}
                        <th aria-label="Delete criterion" />
                      </tr>
                    </thead>
                    <tbody>
                      {ws.criteria.map((c) => {
                        const share =
                          report.totalWeight > 0 ? ((c.weight / report.totalWeight) * 100).toFixed(0) : '0';
                        return (
                          <tr key={c.id}>
                            <td>
                              <input
                                type="text"
                                className="text-input"
                                aria-label={`Criterion name ${c.name}`}
                                value={c.name}
                                onChange={(e) => updateCriterionName(c.id, e.target.value)}
                              />
                            </td>
                            <td>
                              <input
                                type="number"
                                min={0}
                                max={100}
                                disabled={weightsFrozen}
                                className="num-input"
                                aria-label={`Weight for ${c.name}`}
                                value={c.weight}
                                onChange={(e) => updateCriterionWeight(c.id, e.target.value)}
                              />
                            </td>
                            <td className="kpi-mono">{share}%</td>
                            {ws.options.map((o) => (
                              <td key={`${c.id}-${o.id}`}>
                                <input
                                  type="number"
                                  min={0}
                                  max={10}
                                  step={0.5}
                                  className="num-input"
                                  aria-label={`${o.name} score for ${c.name}`}
                                  value={o.scores[c.id] ?? 0}
                                  onChange={(e) => updateOptionScore(o.id, c.id, e.target.value)}
                                />
                              </td>
                            ))}
                            <td>
                              <button
                                type="button"
                                className="icon-btn"
                                aria-label={`Remove ${c.name}`}
                                disabled={ws.criteria.length <= 1}
                                onClick={() => removeCriterion(c.id)}
                              >
                                <Trash2 size={14} />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>

            <aside className="panel">
              <div className="panel-head">
                <h2 className="panel-title">Rank-Reversal Sensitivity Tornado</h2>
              </div>
              <div className="panel-body">
                <div className="rank-list">
                  {report.ranked.map((r) => (
                    <div key={r.option.id} className="rank-row" data-winner={r.rank === 1}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <strong>
                          #{r.rank} {r.option.name}
                        </strong>
                        <input
                          type="text"
                          className="opt-summary-input"
                          aria-label={`Summary for ${r.option.name}`}
                          placeholder="Brief architectural trade-off summary..."
                          value={r.option.summary}
                          onChange={(e) => updateOptionMeta(r.option.id, { summary: e.target.value })}
                        />
                      </div>
                      <span className="kpi-mono" style={{ fontWeight: 700, fontSize: 16 }}>
                        {r.weightedScore.toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>

                <TornadoChart report={report} />

                {peerLabel && (
                  <div className="peer-diff-box">
                    <strong>Peer Review Diff ({peerLabel})</strong>
                    {disagreements.length === 0 ? (
                      <p className="muted-note" style={{ margin: '4px 0 0' }}>
                        No score gaps &ge; 3 points detected between reviewers.
                      </p>
                    ) : (
                      <ul className="peer-diff-list">
                        {disagreements.map((d, idx) => (
                          <li key={idx}>
                            <strong>{d.optionName}</strong> &middot; {d.criterionName}: You{' '}
                            <code>{d.primaryScore}</code> vs Peer <code>{d.peerScore}</code> (
                            <code>&Delta;{d.delta}</code>)
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            </aside>
          </div>
        )}

        {activeTab === 'premortem' && (
          <section className="panel">
            <div className="panel-head">
              <h2 className="panel-title">Pre-Mortem Failure Modes &amp; Falsifiable Revisit Triggers</h2>
              <button type="button" className="btn-primary" onClick={addRisk}>
                <Plus size={14} />
                Add Failure Mode
              </button>
            </div>
            <div className="panel-body">
              <div style={{ marginBottom: 16 }}>
                <label className="field-lbl" htmlFor="adr-context">
                  Decision Context &amp; Constraints
                </label>
                <textarea
                  id="adr-context"
                  className="text-area"
                  value={ws.context}
                  onChange={(e) => setWs((prev) => ({ ...prev, context: e.target.value }))}
                />
              </div>

              <div className="risk-list">
                {ws.preMortem.map((risk) => (
                  <div key={risk.id} className="risk-card">
                    <div>
                      <label className="field-lbl">Failure Mode (12 months out)</label>
                      <input
                        type="text"
                        className="text-input"
                        value={risk.failureMode}
                        placeholder="How could #1 fail in production?"
                        onChange={(e) => updateRisk(risk.id, { failureMode: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="field-lbl">90-Day Early Warning Signal</label>
                      <input
                        type="text"
                        className="text-input"
                        value={risk.signal}
                        placeholder="Measurable metric that triggers revisit"
                        onChange={(e) => updateRisk(risk.id, { signal: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="field-lbl">Concrete Mitigation</label>
                      <input
                        type="text"
                        className="text-input"
                        value={risk.mitigation}
                        placeholder="Escape hatch or safeguard"
                        onChange={(e) => updateRisk(risk.id, { mitigation: e.target.value })}
                      />
                    </div>
                    <div className="btn-group">
                      <select
                        aria-label="Risk severity"
                        className="select-input"
                        value={risk.severity}
                        onChange={(e) =>
                          updateRisk(risk.id, {
                            severity: e.target.value as PreMortemRisk['severity'],
                          })
                        }
                      >
                        <option value="high">High</option>
                        <option value="medium">Medium</option>
                        <option value="low">Low</option>
                      </select>
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label="Delete failure mode"
                        onClick={() => removeRisk(risk.id)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {activeTab === 'adr' && (
          <section className="panel">
            <div className="panel-head">
              <h2 className="panel-title">Git-Ready ADR-{ws.adrNumber}.md Preview</h2>
              <div className="btn-group">
                <button type="button" className="btn-secondary" onClick={() => void copyAdr()}>
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                  {copied ? 'Copied' : 'Copy Markdown'}
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() =>
                    downloadText(
                      `ADR-${ws.adrNumber}-${slugifyTitle(ws.title)}.md`,
                      adrMarkdown,
                      'text/markdown;charset=utf-8',
                    )
                  }
                >
                  <Download size={14} />
                  Download .md
                </button>
              </div>
            </div>
            <div className="panel-body">
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '100px minmax(0, 1fr) 150px',
                  gap: 10,
                  marginBottom: 14,
                }}
              >
                <div>
                  <label className="field-lbl" htmlFor="adr-num">
                    ADR #
                  </label>
                  <input
                    id="adr-num"
                    type="text"
                    className="text-input kpi-mono"
                    value={ws.adrNumber}
                    onChange={(e) => setWs((prev) => ({ ...prev, adrNumber: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="field-lbl" htmlFor="adr-title">
                    ADR Title
                  </label>
                  <input
                    id="adr-title"
                    type="text"
                    className="text-input"
                    value={ws.title}
                    onChange={(e) => setWs((prev) => ({ ...prev, title: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="field-lbl" htmlFor="adr-status">
                    Status
                  </label>
                  <select
                    id="adr-status"
                    className="select-input"
                    style={{ width: '100%' }}
                    value={ws.status}
                    onChange={(e) =>
                      setWs((prev) => ({
                        ...prev,
                        status: e.target.value as DecisionWorkspace['status'],
                      }))
                    }
                  >
                    <option value="Proposed">Proposed</option>
                    <option value="Accepted">Accepted</option>
                    <option value="Superseded">Superseded</option>
                  </select>
                </div>
              </div>

              <pre className="adr-pre">
                <code>{adrMarkdown}</code>
              </pre>
            </div>
          </section>
        )}
      </main>

      <footer className="footer">
        100% browser-local decision analysis &mdash; commit exported ADR Markdown directly into Git &middot;{' '}
        <a href="https://github.com/ZeroneBlaize/weighpoint" target="_blank" rel="noreferrer">
          ZeroneBlaize/weighpoint
        </a>
      </footer>
    </div>
  );
}
