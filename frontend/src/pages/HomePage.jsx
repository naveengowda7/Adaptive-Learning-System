import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import "./Home.css";

const FEATURES = [
  {
    icon: "🧠",
    title: "Bayesian Knowledge Tracing",
    desc: "Every answer updates a probabilistic model of what you know. Not a score — a true probability per concept.",
  },
  {
    icon: "💬",
    title: "Three Learning Modes",
    desc: "Concept mode for structured learning. Query mode for Socratic dialogue. Project mode for hands-on building.",
  },
  {
    icon: "🎯",
    title: "Personalised Remediation",
    desc: "When you fail, AI reads your actual code, finds the exact mistake, and builds a lesson around it.",
  },
  {
    icon: "📉",
    title: "Forgetting Curve",
    desc: "Knowledge decays over time. The system tracks decay per concept and tells you what to review today.",
  },
  {
    icon: "🏗️",
    title: "Mini Projects",
    desc: "Build real programs. AI evaluates correctness, concept usage, and code quality. Pass bar adapts to your BKT state.",
  },
  {
    icon: "⚡",
    title: "Adaptive Path",
    desc: "Your learning path reorders itself based on your mastery. Weak concepts get more practice. Strong ones advance.",
  },
];

const CURRICULUM = [
  {
    num: "01",
    title: "Variables & Data Types",
    diff: "EASY",
    color: "#39d98a",
  },
  {
    num: "02",
    title: "Conditionals & Boolean Logic",
    diff: "EASY",
    color: "#39d98a",
  },
  { num: "03", title: "Loops & Iteration", diff: "EASY", color: "#39d98a" },
  { num: "04", title: "Lists & Indexing", diff: "MEDIUM", color: "#ffb547" },
  { num: "05", title: "Dictionaries & Sets", diff: "MEDIUM", color: "#ffb547" },
  { num: "06", title: "Functions & Scope", diff: "MEDIUM", color: "#ffb547" },
  { num: "07", title: "Classes & OOP", diff: "HARD", color: "#ff5c5c" },
  {
    num: "08",
    title: "Exceptions & Error Handling",
    diff: "HARD",
    color: "#ff5c5c",
  },
  { num: "09", title: "File I/O & JSON", diff: "HARD", color: "#ff5c5c" },
];

export default function HomePage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  if (user) {
    navigate("/dashboard");
    return null;
  }

  return (
    <div className="home-shell">
      <nav className="home-nav">
        <span className="home-logo">// AI_TUTOR</span>
        <div className="home-nav-links">
          <button
            className="btn-nav-outline"
            onClick={() => navigate("/login")}
          >
            Sign in
          </button>
          <button
            className="btn-nav-primary"
            onClick={() => navigate("/register")}
          >
            Get started
          </button>
        </div>
      </nav>

      <section className="hero">
        <div className="hero-tag">Intelligent Tutoring System · Python</div>
        <h1 className="hero-title">
          Learn Python the way
          <br />
          <span className="hero-accent">your brain actually works.</span>
        </h1>
        <p className="hero-sub">
          An AI-powered tutor that tracks your knowledge state per concept using
          Bayesian inference, adapts your learning path in real time, and builds
          personalised lessons from your exact mistakes.
        </p>
        <div className="hero-cta">
          <button
            className="btn-hero-primary"
            onClick={() => navigate("/register")}
          >
            Start learning free →
          </button>
          <button
            className="btn-hero-outline"
            onClick={() => navigate("/login")}
          >
            Sign in
          </button>
        </div>
        <div className="hero-stats">
          {[
            ["38", "concepts tracked"],
            ["6", "BKT parameters"],
            ["3", "learning modes"],
            ["∞", "adaptive depth"],
          ].map(([n, l]) => (
            <div key={l} className="hero-stat">
              <span className="hero-stat-num">{n}</span>
              <span className="hero-stat-label">{l}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="home-section">
        <p className="section-label">// HOW IT WORKS</p>
        <h2 className="section-title">
          Built on real educational ML research.
        </h2>
        <div className="features-grid">
          {FEATURES.map((f) => (
            <div key={f.title} className="feature-card">
              <span className="feature-icon">{f.icon}</span>
              <h3 className="feature-title">{f.title}</h3>
              <p className="feature-desc">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="home-section">
        <p className="section-label">// CURRICULUM</p>
        <h2 className="section-title">
          9 modules. 38 concepts. Fully adaptive.
        </h2>
        <div className="curriculum-list">
          {CURRICULUM.map((m) => (
            <div key={m.num} className="curriculum-item">
              <span className="curriculum-num">{m.num}</span>
              <span className="curriculum-title">{m.title}</span>
              <span className="curriculum-diff" style={{ color: m.color }}>
                {m.diff}
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="home-section bkt-explainer">
        <p className="section-label">// THE SCIENCE</p>
        <h2 className="section-title">What is Bayesian Knowledge Tracing?</h2>
        <div className="bkt-cards">
          {[
            {
              param: "p_init",
              label: "Prior Knowledge",
              desc: "Probability you already know a concept before we teach it.",
            },
            {
              param: "p_learn",
              label: "Learning Rate",
              desc: "Probability of learning a concept after each attempt.",
            },
            {
              param: "p_slip",
              label: "Slip Probability",
              desc: "Chance of getting it wrong despite knowing it. Careless errors.",
            },
            {
              param: "p_guess",
              label: "Guess Probability",
              desc: "Chance of getting it right without knowing it. Lucky guesses.",
            },
            {
              param: "p_forget",
              label: "Forgetting Rate",
              desc: "Knowledge decays exponentially over time without practice. [New]",
            },
            {
              param: "p_mastery",
              label: "Mastery Threshold",
              desc: "Each concept has its own bar. Harder topics need higher confidence. [New]",
            },
          ].map((b) => (
            <div key={b.param} className="bkt-card">
              <code className="bkt-param">{b.param}</code>
              <p className="bkt-param-label">{b.label}</p>
              <p className="bkt-param-desc">{b.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="home-cta-section">
        <h2 className="cta-title">Ready to learn smarter?</h2>
        <p className="cta-sub">
          Free. No credit card. Start your first module in 30 seconds.
        </p>
        <button
          className="btn-hero-primary"
          onClick={() => navigate("/register")}
        >
          Create your account →
        </button>
      </section>

      <footer className="home-footer">
        <span className="home-logo">// AI_TUTOR</span>
        <span style={{ color: "var(--text-muted)", fontSize: "0.75rem" }}>
          Built with BKT · Corbett & Anderson (1994) · Ebbinghaus (1885)
        </span>
      </footer>
    </div>
  );
}
