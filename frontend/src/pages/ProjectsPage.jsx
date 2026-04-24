import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { projectApi } from "../api/projects";
import "./Learn.css";
import "./Project.css";

const PHASE_COLORS = {
  "Foundation — Data": "#39d98a",
  "Logic & Decisions": "#ffb547",
  "Iteration & Loops": "#ff9f43",
  "Lists & Collections": "#5c6bff",
  "Dictionaries & Sets": "#a29bfe",
  Functions: "#fd79a8",
  "Object-Oriented Programming": "#e17055",
  "Error Handling": "#ff5c5c",
  "File I/O & Persistence": "#00cec9",
};

const ALL_PHASES = Object.keys(PHASE_COLORS);

export default function ProjectsPage() {
  const navigate = useNavigate();
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    projectApi
      .list()
      .then(({ data }) => {
        if (data.success && data.data.projects.length > 0) {
          setProject(data.data.projects[0]); // single capstone
        }
      })
      .catch(() => setError("Could not load project."))
      .finally(() => setLoading(false));
  }, []);

  if (loading)
    return (
      <div className="project-shell">
        <div className="learn-loading">Loading capstone project...</div>
      </div>
    );

  if (error)
    return (
      <div className="project-shell">
        <div className="alert alert-error" style={{ margin: 40 }}>
          {error}
        </div>
      </div>
    );

  const stepsCompleted = project?.stepsCompleted || 0;
  const totalSteps = project?.totalSteps || 38;
  const progressPct =
    totalSteps > 0 ? Math.round((stepsCompleted / totalSteps) * 100) : 0;

  return (
    <div className="project-shell">
      <header className="learn-header">
        <button className="back-btn" onClick={() => navigate("/dashboard")}>
          ← Dashboard
        </button>
        <p className="detail-label" style={{ margin: 0 }}>
          // CAPSTONE PROJECT
        </p>
        <span />
      </header>

      <div className="capstone-page">
        <div className="capstone-hero">
          <div className="capstone-hero-left">
            <span className="capstone-badge">🏆 Full Python Capstone</span>
            <h1 className="capstone-title">Student Record System</h1>
            <p className="capstone-subtitle">
              Build a complete, real-world Python application from scratch — one
              concept at a time. Cover all 38 Python concepts across 9 learning
              phases.
            </p>

            {project?.started && (
              <div className="capstone-progress">
                <div className="capstone-progress-bar">
                  <div
                    className="capstone-progress-fill"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <span className="capstone-progress-label">
                  {stepsCompleted} / {totalSteps} steps · {progressPct}%
                  complete
                </span>
              </div>
            )}

            <button
              className="btn-primary"
              style={{
                marginTop: 24,
                padding: "13px 32px",
                fontSize: "0.95rem",
              }}
              onClick={() => navigate(`/projects/${project._id}`)}
            >
              {project?.completed
                ? "✓ View Completed Project"
                : project?.started
                  ? `Continue → Step ${project.currentStep || 1}`
                  : "Start Capstone Project →"}
            </button>
          </div>

          <div className="capstone-stats">
            {[
              { num: "38", label: "Concepts", icon: "📚" },
              { num: "9", label: "Phases", icon: "🗺" },
              { num: "30+", label: "Steps", icon: "📝" },
              { num: "1", label: "Real Project", icon: "🏗️" },
            ].map((s) => (
              <div key={s.label} className="capstone-stat">
                <span className="capstone-stat-icon">{s.icon}</span>
                <span className="capstone-stat-num">{s.num}</span>
                <span className="capstone-stat-label">{s.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="capstone-section">
          <p className="detail-label">// WHAT YOU WILL BUILD</p>
          <div className="capstone-features-grid">
            {[
              {
                icon: "👤",
                title: "Student Records",
                desc: "Store name, age, grades, subjects for multiple students",
              },
              {
                icon: "📊",
                title: "Grade Analytics",
                desc: "Calculate averages, assign letter grades, find top students",
              },
              {
                icon: "🔍",
                title: "Search & Filter",
                desc: "Find students by name, filter by passing/failing grade",
              },
              {
                icon: "🏛️",
                title: "OOP Design",
                desc: "Student class with inheritance for Graduate students",
              },
              {
                icon: "🛡️",
                title: "Error Handling",
                desc: "Custom exceptions, graceful error recovery",
              },
              {
                icon: "💾",
                title: "File Persistence",
                desc: "Save and load all records from a JSON file",
              },
            ].map((f) => (
              <div key={f.title} className="capstone-feature-card">
                <span className="capstone-feature-icon">{f.icon}</span>
                <div>
                  <p className="capstone-feature-title">{f.title}</p>
                  <p className="capstone-feature-desc">{f.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="capstone-section">
          <p className="detail-label">// LEARNING JOURNEY — 9 PHASES</p>
          <div className="phase-roadmap">
            {ALL_PHASES.map((phase, i) => (
              <div key={phase} className="phase-item">
                <div
                  className="phase-dot"
                  style={{ background: PHASE_COLORS[phase] }}
                />
                <div className="phase-info">
                  <span className="phase-num">Phase {i + 1}</span>
                  <span className="phase-name">{phase}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="capstone-section">
          <p className="detail-label">// HOW IT WORKS</p>
          <div className="how-it-works-list">
            {[
              {
                step: "01",
                title: "AI analyses your knowledge",
                desc: "When you start, the system checks your BKT knowledge state across all 38 concepts and personalises the step difficulty and explanation depth accordingly.",
              },
              {
                step: "02",
                title: "One concept per step",
                desc: "Each step teaches exactly one Python concept in depth — definition, syntax, examples, and a small focused exercise that adds that concept to the growing codebase.",
              },
              {
                step: "03",
                title: "Code accumulates",
                desc: "Step 10's editor contains all working code from steps 1-9 plus a stub for step 10. By the final step, you have a complete working program.",
              },
              {
                step: "04",
                title: "Help is always available",
                desc: "Stuck on a step? The AI Helper provides Socratic guidance. Still stuck? Request a focused remedial module for that specific concept.",
              },
              {
                step: "05",
                title: "Final submission",
                desc: "After all steps, submit your complete project for AI evaluation across correctness, concept usage, and code quality. BKT adjusts your pass threshold.",
              },
            ].map((h) => (
              <div key={h.step} className="how-item">
                <span className="how-step-num">{h.step}</span>
                <div className="how-item-content">
                  <p className="how-item-title">{h.title}</p>
                  <p className="how-item-desc">{h.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="capstone-cta">
          <h2 className="capstone-cta-title">
            {project?.completed
              ? "🏆 You completed the capstone!"
              : project?.started
                ? "Continue where you left off"
                : "Ready to build something real?"}
          </h2>
          <p className="capstone-cta-sub">
            {project?.completed
              ? `Final score: ${project.bestScore || 0}% — You can resubmit to improve your score.`
              : project?.started
                ? `You\'re on step ${project.currentStep || 1} of ${totalSteps}. Keep going.`
                : "Complete all 38 concepts. Build a real Python application. Prove you can do it."}
          </p>
          <button
            className="btn-primary"
            style={{ padding: "14px 40px", fontSize: "1rem" }}
            onClick={() => navigate(`/projects/${project._id}`)}
          >
            {project?.completed
              ? "View Project →"
              : project?.started
                ? `Continue → Step ${project.currentStep || 1}`
                : "Start Now →"}
          </button>
        </div>
      </div>
    </div>
  );
}
