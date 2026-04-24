import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { progressApi } from "../api/progress";
import "./Dashboard.css";

const DIFF_COLOR = { EASY: "#39d98a", MEDIUM: "#ffb547", HARD: "#ff5c5c" };

const CONCEPT_CLUSTERS = [
  {
    label: "Variables & Types",
    concepts: ["variables", "data_types", "type_casting"],
  },
  {
    label: "Conditionals & Logic",
    concepts: ["conditionals", "boolean_logic", "comparison_operators"],
  },
  {
    label: "Loops",
    concepts: ["for_loops", "while_loops", "range", "loop_control"],
  },
  {
    label: "Lists",
    concepts: [
      "lists",
      "indexing",
      "slicing",
      "list_methods",
      "list_comprehension",
    ],
  },
  {
    label: "Dictionaries",
    concepts: ["dictionaries", "dict_methods", "sets", "key_value"],
  },
  {
    label: "Functions",
    concepts: [
      "functions",
      "parameters",
      "return_values",
      "scope",
      "default_args",
    ],
  },
  {
    label: "Classes & OOP",
    concepts: ["classes", "objects", "methods", "inheritance", "encapsulation"],
  },
  {
    label: "Exceptions",
    concepts: [
      "exceptions",
      "try_except",
      "raise",
      "finally",
      "custom_exceptions",
    ],
  },
  {
    label: "File I/O",
    concepts: ["file_io", "context_managers", "read_write", "json"],
  },
];

function MasteryBar({ value, max = 1, color }) {
  const pct = Math.round((value / max) * 100);
  const barColor = pct >= 75 ? "#39d98a" : pct >= 45 ? "#ffb547" : "#ff5c5c";
  return (
    <div className="mastery-bar-row">
      <div className="mastery-bar-track">
        <div
          className="mastery-bar-fill"
          style={{ width: `${pct}%`, background: color || barColor }}
        />
      </div>
      <span className="mastery-bar-pct">{pct}%</span>
    </div>
  );
}

function ConceptMasteryCard({ cluster, bktState, emaState }) {
  const [open, setOpen] = useState(false);
  const avg =
    cluster.concepts.reduce((s, c) => s + (bktState[c] ?? 0), 0) /
    cluster.concepts.length;
  const avgPct = Math.round(avg * 100);
  const color = avgPct >= 75 ? "#39d98a" : avgPct >= 45 ? "#ffb547" : "#ff5c5c";

  return (
    <div className={`concept-cluster-card ${open ? "open" : ""}`}>
      <div className="cluster-header" onClick={() => setOpen((o) => !o)}>
        <div className="cluster-left">
          <span className="cluster-chevron">{open ? "▾" : "▸"}</span>
          <span className="cluster-label">{cluster.label}</span>
        </div>
        <div className="cluster-right">
          <div className="cluster-mini-bar">
            <div
              className="cluster-mini-fill"
              style={{ width: `${avgPct}%`, background: color }}
            />
          </div>
          <span className="cluster-avg" style={{ color }}>
            {avgPct}%
          </span>
        </div>
      </div>

      {open && (
        <div className="cluster-concepts">
          {cluster.concepts.map((c) => {
            const bkt = bktState[c] ?? null;
            const ema = emaState[c] ?? null;
            return (
              <div key={c} className="concept-row">
                <span className="concept-name">{c.replace(/_/g, " ")}</span>
                <div className="concept-bars">
                  {bkt !== null && (
                    <div className="concept-bar-wrap">
                      <span className="concept-bar-label">BKT</span>
                      <MasteryBar value={bkt} />
                    </div>
                  )}
                  {ema !== null && (
                    <div className="concept-bar-wrap">
                      <span className="concept-bar-label">EMA</span>
                      <MasteryBar value={ema} color="rgba(92,107,255,0.6)" />
                    </div>
                  )}
                  {bkt === null && ema === null && (
                    <span className="concept-not-seen">not yet practised</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function DashboardPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [pathData, setPathData] = useState(null);
  const [mastery, setMastery] = useState(null);
  const [forgettingReport, setForgettingReport] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modePickerFor, setModePickerFor] = useState(null);
  const [activeTab, setActiveTab] = useState("overview"); // overview | mastery | path

  useEffect(() => {
    loadDashboard();
  }, []);

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const [pathRes, masteryRes] = await Promise.all([
        progressApi.getPath(),
        progressApi.getMastery(),
      ]);
      if (pathRes.data.success) setPathData(pathRes.data.data);
      if (masteryRes.data.success) {
        setMastery(masteryRes.data.data);
        setForgettingReport(
          masteryRes.data.data?.forgettingReport?.needs_review || [],
        );
      }
    } catch {
      setError("Could not load dashboard. Make sure modules are seeded.");
    } finally {
      setLoading(false);
    }
  };

  const handleRegenerate = async () => {
    setLoading(true);
    try {
      await progressApi.regeneratePath();
      await loadDashboard();
    } catch {
      setError("Failed to regenerate path.");
    } finally {
      setLoading(false);
    }
  };

  const bktState = mastery?.bktState || {};
  const emaStateMap = {};
  (mastery?.conceptMastery || []).forEach((c) => {
    emaStateMap[c.conceptId] = c.masteryScore;
  });

  const overallPct = Math.round((mastery?.overallMastery || 0) * 100);
  const bktOverallPct = Math.round((mastery?.bktOverall || 0) * 100);
  const circumference = 2 * Math.PI * 54;

  const stats = [
    {
      num: pathData?.stats?.totalModulesCompleted || 0,
      label: "Modules Completed",
      icon: "✓",
    },
    {
      num: pathData?.stats?.totalQuizzesTaken || 0,
      label: "Quizzes Taken",
      icon: "🧠",
    },
    {
      num: mastery?.conceptMastery?.length || 0,
      label: "Concepts Practised",
      icon: "📚",
    },
    {
      num: forgettingReport.length || 0,
      label: "Need Review",
      icon: "⚠️",
      warn: forgettingReport.length > 0,
    },
  ];

  const masteredCount = Object.values(bktState).filter((v) => v >= 0.7).length;
  const totalConcepts = 38;

  return (
    <div className="dashboard-shell">
      <header className="dash-header">
        <span className="dash-logo">// AI_TUTOR</span>
        <nav className="dash-nav-tabs">
          {[
            { key: "overview", label: "⌂ Overview" },
            { key: "mastery", label: " Mastery" },
            { key: "path", label: "Path" },
          ].map((tab) => (
            <button
              key={tab.key}
              className={`dash-tab ${activeTab === tab.key ? "active" : ""}`}
              onClick={() => setActiveTab(tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </nav>
        <div className="dash-header-right">
          <button
            className="dash-nav-btn"
            onClick={() => navigate("/projects")}
          >
            Projects
          </button>

          <span className="dash-username">{user?.displayName}</span>
          <button className="btn-logout" onClick={logout}>
            Sign out
          </button>
        </div>
      </header>

      <main className="dash-main">
        {error && (
          <div className="alert alert-error" style={{ marginBottom: 24 }}>
            {error}
          </div>
        )}

        {loading && (
          <div className="path-loading">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="path-skeleton" />
            ))}
          </div>
        )}

        {!loading && (
          <>
            {activeTab === "overview" && (
              <div className="tab-content">
                <div className="overview-hero">
                  <div className="overview-hero-left">
                    <p className="dash-label">// STUDY STATUS</p>
                    <h1 className="dash-title">
                      {overallPct === 0
                        ? `Let's get started, ${user?.displayName?.split(" ")[0]}.`
                        : overallPct < 40
                          ? `Keep going, ${user?.displayName?.split(" ")[0]}.`
                          : overallPct < 75
                            ? `Good progress, ${user?.displayName?.split(" ")[0]}.`
                            : `Almost there, ${user?.displayName?.split(" ")[0]}!`}
                    </h1>
                    <p className="overview-sub">
                      {masteredCount} of {totalConcepts} concepts mastered · BKT
                      p(L) ≥ 70%
                    </p>
                  </div>

                  <div className="dual-rings">
                    <div className="ring-wrap">
                      <svg viewBox="0 0 120 120" className="mastery-ring-lg">
                        <circle
                          cx="60"
                          cy="60"
                          r="54"
                          fill="none"
                          stroke="var(--border)"
                          strokeWidth="8"
                        />
                        <circle
                          cx="60"
                          cy="60"
                          r="54"
                          fill="none"
                          stroke="var(--accent)"
                          strokeWidth="8"
                          strokeDasharray={circumference}
                          strokeDashoffset={
                            circumference * (1 - overallPct / 100)
                          }
                          strokeLinecap="round"
                          transform="rotate(-90 60 60)"
                        />
                      </svg>
                      <div className="ring-text">
                        <span className="ring-pct">{overallPct}%</span>
                        <span className="ring-label">EMA</span>
                      </div>
                    </div>
                    <div className="ring-wrap">
                      <svg viewBox="0 0 120 120" className="mastery-ring-lg">
                        <circle
                          cx="60"
                          cy="60"
                          r="54"
                          fill="none"
                          stroke="var(--border)"
                          strokeWidth="8"
                        />
                        <circle
                          cx="60"
                          cy="60"
                          r="54"
                          fill="none"
                          stroke="var(--green)"
                          strokeWidth="8"
                          strokeDasharray={circumference}
                          strokeDashoffset={
                            circumference * (1 - bktOverallPct / 100)
                          }
                          strokeLinecap="round"
                          transform="rotate(-90 60 60)"
                        />
                      </svg>
                      <div className="ring-text">
                        <span
                          className="ring-pct"
                          style={{ color: "var(--green)" }}
                        >
                          {bktOverallPct}%
                        </span>
                        <span className="ring-label">BKT</span>
                      </div>
                    </div>
                    <div className="rings-legend">
                      <div className="legend-item">
                        <span
                          className="legend-dot"
                          style={{ background: "var(--accent)" }}
                        />
                        EMA — recent performance
                      </div>
                      <div className="legend-item">
                        <span
                          className="legend-dot"
                          style={{ background: "var(--green)" }}
                        />
                        BKT — true knowledge
                      </div>
                    </div>
                  </div>
                </div>

                <div className="stats-row">
                  {stats.map((s) => (
                    <div
                      key={s.label}
                      className={`stat-card ${s.warn ? "stat-warn" : ""}`}
                    >
                      <span className="stat-icon">{s.icon}</span>
                      <span className="stat-num">{s.num}</span>
                      <span className="stat-label">{s.label}</span>
                    </div>
                  ))}
                </div>

                {forgettingReport.length > 0 && (
                  <div className="alert-card alert-decay">
                    <div className="alert-card-header">
                      <span className="alert-card-icon">📉</span>
                      <div>
                        <p className="alert-card-title">
                          Knowledge decay detected
                        </p>
                        <p className="alert-card-sub">
                          {forgettingReport.length} concept
                          {forgettingReport.length > 1 ? "s have" : " has"}{" "}
                          decayed since your last session. Review them to
                          maintain mastery.
                        </p>
                      </div>
                    </div>
                    <div className="decay-tags">
                      {forgettingReport.map((r) => (
                        <div key={r.concept_id} className="decay-tag">
                          <span className="decay-concept">
                            {r.concept_id.replace(/_/g, " ")}
                          </span>
                          <span className="decay-arrow">
                            {Math.round(r.p_l_original * 100)}% →{" "}
                            {Math.round(r.p_l_now * 100)}%
                          </span>
                          <span className="decay-days">
                            {r.days_elapsed}d ago
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {pathData?.currentModule && (
                  <div className="up-next-card">
                    <div className="up-next-left">
                      <p className="current-label">// UP NEXT</p>
                      <h2 className="current-title">
                        {pathData.currentModule.moduleTitle}
                      </h2>
                      <div className="up-next-meta">
                        <span
                          className="module-difficulty"
                          style={{
                            color:
                              DIFF_COLOR[pathData.currentModule.difficulty],
                          }}
                        >
                          {pathData.currentModule.difficulty}
                        </span>
                        <span className="meta-sep">·</span>
                        <span className="meta-text">
                          {pathData.currentModule.pedagogyType} module
                        </span>
                        {pathData.currentModule.source === "ai_remedial" && (
                          <span className="remedial-tag">📚 remedial</span>
                        )}
                      </div>
                      <div className="up-next-concepts">
                        {pathData.currentModule.concepts
                          ?.slice(0, 4)
                          .map((c) => (
                            <span key={c} className="concept-tag-sm">
                              {c.replace(/_/g, " ")}
                            </span>
                          ))}
                      </div>
                    </div>

                    <div className="up-next-actions">
                      {modePickerFor === pathData.currentModule._id ? (
                        <div className="mode-picker">
                          <p className="mode-picker-label">
                            Choose how to learn
                          </p>
                          <button
                            className="btn-mode"
                            onClick={() =>
                              navigate(
                                pathData.currentModule.source === "ai_remedial"
                                  ? `/remedial/${pathData.currentModule._id}`
                                  : `/learn/${pathData.currentModule._id}`,
                              )
                            }
                          >
                            📖 Concept Mode
                            <span className="mode-desc">
                              Read → Quiz → Code
                            </span>
                          </button>
                          <button
                            className="btn-mode btn-mode-query"
                            onClick={() =>
                              navigate(`/query/${pathData.currentModule._id}`)
                            }
                          >
                            💬 Query Mode
                            <span className="mode-desc">
                              Dialogue → Quiz → Code
                            </span>
                          </button>
                        </div>
                      ) : (
                        <button
                          className="btn-primary btn-start-lg"
                          onClick={() => {
                            if (
                              pathData.currentModule.source === "ai_remedial"
                            ) {
                              navigate(
                                `/remedial/${pathData.currentModule._id}`,
                              );
                            } else {
                              setModePickerFor(pathData.currentModule._id);
                            }
                          }}
                        >
                          Start Learning →
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {Object.keys(bktState).length > 0 && (
                  <div className="weak-concepts-card">
                    <p className="dash-label">// WEAKEST CONCEPTS (BKT)</p>
                    <div className="weak-list">
                      {Object.entries(bktState)
                        .sort(([, a], [, b]) => a - b)
                        .slice(0, 5)
                        .map(([concept, pl]) => (
                          <div key={concept} className="weak-item">
                            <span className="weak-name">
                              {concept.replace(/_/g, " ")}
                            </span>
                            <div className="weak-bar-track">
                              <div
                                className="weak-bar-fill"
                                style={{
                                  width: `${Math.round(pl * 100)}%`,
                                  background:
                                    pl >= 0.7
                                      ? "#39d98a"
                                      : pl >= 0.45
                                        ? "#ffb547"
                                        : "#ff5c5c",
                                }}
                              />
                            </div>
                            <span
                              className="weak-pct"
                              style={{
                                color:
                                  pl >= 0.7
                                    ? "#39d98a"
                                    : pl >= 0.45
                                      ? "#ffb547"
                                      : "#ff5c5c",
                              }}
                            >
                              {Math.round(pl * 100)}%
                            </span>
                          </div>
                        ))}
                    </div>
                    <button
                      className="btn-text-link"
                      onClick={() => setActiveTab("mastery")}
                    >
                      View all concepts →
                    </button>
                  </div>
                )}
              </div>
            )}

            {activeTab === "mastery" && (
              <div className="tab-content">
                <div className="mastery-tab-header">
                  <div>
                    <p className="dash-label">// CONCEPT MASTERY</p>
                    <h2 className="section-h2">
                      All 38 concepts tracked by BKT + EMA
                    </h2>
                  </div>
                  <div className="mastery-legend">
                    <span className="legend-chip legend-green">
                      ≥75% mastered
                    </span>
                    <span className="legend-chip legend-amber">
                      45–74% learning
                    </span>
                    <span className="legend-chip legend-red">
                      &lt;45% needs work
                    </span>
                  </div>
                </div>

                <div className="heatmap-wrap">
                  {CONCEPT_CLUSTERS.map((cluster) =>
                    cluster.concepts.map((concept) => {
                      const pl = bktState[concept] ?? 0;
                      const pct = Math.round(pl * 100);
                      const bg =
                        pl === 0
                          ? "var(--bg-card)"
                          : pl >= 0.7
                            ? `rgba(57,217,138,${0.2 + pl * 0.5})`
                            : pl >= 0.45
                              ? `rgba(255,181,71,${0.2 + pl * 0.4})`
                              : `rgba(255,92,92,${0.15 + pl * 0.3})`;
                      return (
                        <div
                          key={concept}
                          className="heatmap-cell"
                          style={{ background: bg }}
                          title={`${concept.replace(/_/g, " ")}: ${pct}%`}
                        >
                          <span className="heatmap-label">
                            {concept.replace(/_/g, " ")}
                          </span>
                          <span className="heatmap-pct">
                            {pl > 0 ? `${pct}%` : "—"}
                          </span>
                        </div>
                      );
                    }),
                  )}
                </div>

                <div className="clusters-list">
                  {CONCEPT_CLUSTERS.map((cluster) => (
                    <ConceptMasteryCard
                      key={cluster.label}
                      cluster={cluster}
                      bktState={bktState}
                      emaState={emaStateMap}
                    />
                  ))}
                </div>
              </div>
            )}

            {activeTab === "path" && pathData && (
              <div className="tab-content">
                <div className="path-tab-header">
                  <div>
                    <p className="dash-label">// LEARNING PATH</p>
                    <h2 className="section-h2">
                      {pathData.stats?.totalModulesCompleted || 0} of{" "}
                      {pathData.totalModules} modules completed
                    </h2>
                  </div>
                  <div style={{ display: "flex", gap: 10 }}>
                    {pathData.adaptive && (
                      <span className="adaptive-badge">⚡ adaptive</span>
                    )}
                    <button className="btn-regen" onClick={handleRegenerate}>
                      ↻ Adapt Path
                    </button>
                  </div>
                </div>

                <div className="path-progress-bar">
                  <div
                    className="path-progress-fill"
                    style={{
                      width: `${
                        pathData.totalModules > 0
                          ? Math.round(
                              ((pathData.stats?.totalModulesCompleted || 0) /
                                pathData.totalModules) *
                                100,
                            )
                          : 0
                      }%`,
                    }}
                  />
                </div>
                <p
                  style={{
                    fontSize: "0.72rem",
                    color: "var(--text-muted)",
                    marginBottom: 24,
                  }}
                >
                  {Math.round(
                    ((pathData.stats?.totalModulesCompleted || 0) /
                      Math.max(pathData.totalModules, 1)) *
                      100,
                  )}
                  % complete
                </p>

                <div className="path-list">
                  {pathData.path.map((mod, i) => {
                    const isCurrent = i === pathData.currentIndex;
                    const isCompleted = i < pathData.currentIndex;
                    const isRemedial = mod.source === "ai_remedial";
                    return (
                      <div
                        key={mod._id}
                        className={`path-item ${isCurrent ? "current" : ""} ${isCompleted ? "completed" : ""} ${isRemedial ? "remedial" : ""}`}
                      >
                        <div className="path-item-num">
                          {isCompleted ? "✓" : isCurrent ? "▶" : i + 1}
                        </div>
                        <div className="path-item-info">
                          <div className="path-item-title-row">
                            <span className="path-item-title">
                              {mod.moduleTitle}
                            </span>
                            {isRemedial && (
                              <span className="path-remedial-badge">
                                remedial
                              </span>
                            )}
                          </div>
                          <div className="path-item-meta-row">
                            <span
                              style={{
                                color: DIFF_COLOR[mod.difficulty],
                                fontSize: "0.68rem",
                                fontWeight: 700,
                              }}
                            >
                              {mod.difficulty}
                            </span>
                            <span className="meta-sep">·</span>
                            <span>{mod.pedagogyType}</span>
                            {mod.concepts?.slice(0, 2).map((c) => (
                              <span key={c} className="concept-tag-sm">
                                {c.replace(/_/g, " ")}
                              </span>
                            ))}
                          </div>
                        </div>
                        {isCurrent && (
                          <button
                            className="btn-start-sm"
                            onClick={() =>
                              navigate(
                                isRemedial
                                  ? `/remedial/${mod._id}`
                                  : `/learn/${mod._id}`,
                              )
                            }
                          >
                            Continue
                          </button>
                        )}
                        {isCompleted && (
                          <span
                            style={{
                              fontSize: "0.68rem",
                              color: "var(--green)",
                              fontFamily: "var(--font-mono)",
                            }}
                          >
                            done
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
