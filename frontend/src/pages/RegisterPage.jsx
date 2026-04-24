import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import "./Auth.css";

export default function RegisterPage() {
  const navigate = useNavigate();
  const { register, loading } = useAuth();

  const [form, setForm] = useState({
    email: "",
    password: "",
    displayName: "",
  });
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    setFieldErrors((prev) => ({ ...prev, [e.target.name]: "" }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setFieldErrors({});
    const result = await register(form);
    if (result.success) {
      navigate("/dashboard");
    } else {
      setError(result.message);
      if (result.errors?.length) {
        const fe = {};
        result.errors.forEach(({ field, message }) => {
          fe[field] = message;
        });
        setFieldErrors(fe);
      }
    }
  };

  return (
    <div className="auth-shell">
      <div className="auth-brand">
        <span className="brand-tag">// AI_TUTOR</span>
        <h1 className="brand-title">
          Learn Python.
          <br />
          Adapted to you.
        </h1>
        <p className="brand-sub">
          A personalised tutoring system powered by Bayesian Knowledge Tracing.
          Choose how you want to learn each module — concept, dialogue, or
          project.
        </p>
        <div className="brand-stats">
          <div className="stat">
            <span>38</span>
            <small>Concepts</small>
          </div>
          <div className="stat">
            <span>6</span>
            <small>BKT Params</small>
          </div>
          <div className="stat">
            <span>3</span>
            <small>Learn Modes</small>
          </div>
          <div className="stat">
            <span>∞</span>
            <small>Adaptive</small>
          </div>
        </div>

        <div className="brand-modes">
          <div className="brand-mode">
            <span className="brand-mode-icon">📖</span>
            <div>
              <p className="brand-mode-name">Concept Mode</p>
              <p className="brand-mode-desc">Read → Quiz → Code</p>
            </div>
          </div>
          <div className="brand-mode">
            <span className="brand-mode-icon">💬</span>
            <div>
              <p className="brand-mode-name">Query Mode</p>
              <p className="brand-mode-desc">Ask → Dialogue → Quiz</p>
            </div>
          </div>
          <div className="brand-mode">
            <span className="brand-mode-icon">🏗️</span>
            <div>
              <p className="brand-mode-name">Projects</p>
              <p className="brand-mode-desc">Build real programs</p>
            </div>
          </div>
        </div>
      </div>

      <div className="auth-panel">
        <div className="auth-card">
          <div className="auth-header">
            <p className="auth-label">// REGISTER</p>
            <h2 className="auth-title">Create your account</h2>
            <p className="auth-subtitle">
              You'll choose how to study each module when you start it.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="auth-form">
            {error && <div className="alert alert-error">{error}</div>}

            <div className="input-group">
              <label>Display Name</label>
              <input
                name="displayName"
                type="text"
                placeholder="e.g. Naveen"
                value={form.displayName}
                onChange={handleChange}
                required
                minLength={2}
              />
              {fieldErrors.displayName && (
                <span className="field-error">{fieldErrors.displayName}</span>
              )}
            </div>

            <div className="input-group">
              <label>Email</label>
              <input
                name="email"
                type="email"
                placeholder="you@example.com"
                value={form.email}
                onChange={handleChange}
                required
              />
              {fieldErrors.email && (
                <span className="field-error">{fieldErrors.email}</span>
              )}
            </div>

            <div className="input-group">
              <label>Password</label>
              <input
                name="password"
                type="password"
                placeholder="Min 8 characters"
                value={form.password}
                onChange={handleChange}
                required
                minLength={8}
              />
              {fieldErrors.password && (
                <span className="field-error">{fieldErrors.password}</span>
              )}
            </div>

            <button className="btn-primary" type="submit" disabled={loading}>
              {loading ? "Creating account..." : "Start Learning →"}
            </button>

            <p className="auth-switch">
              Already have an account? <Link to="/login">Sign in</Link>
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
