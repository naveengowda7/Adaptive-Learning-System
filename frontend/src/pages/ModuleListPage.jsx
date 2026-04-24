import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { moduleApi } from "../api/modules";
import { useAuth } from "../hooks/useAuth";
import "./Modules.css";

const DIFFICULTY_COLOR = {
  EASY: "#39d98a",
  MEDIUM: "#ffb547",
  HARD: "#ff5c5c",
};
const PEDAGOGY_ICON = { content: "📖", query: "🔍", project: "🛠" };

export default function ModuleListPage() {
  const navigate = useNavigate();
  const { logout } = useAuth();

  const [modules, setModules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filters, setFilters] = useState({ pedagogy: "", difficulty: "" });

  useEffect(() => {
    fetchModules();
  }, [filters]);

  const fetchModules = async () => {
    setLoading(true);
    setError("");
    try {
      const params = {};
      if (filters.pedagogy) params.pedagogy = filters.pedagogy;
      if (filters.difficulty) params.difficulty = filters.difficulty;

      const { data } = await moduleApi.list(params);
      if (data.success) setModules(data.data.items);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load modules");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modules-shell">
      <header className="modules-header">
        <button className="back-btn" onClick={() => navigate("/dashboard")}>
          ← Dashboard
        </button>
        <span className="modules-title">// MODULES</span>
        <button className="btn-logout-sm" onClick={logout}>
          Sign out
        </button>
      </header>

      <div className="modules-body">
        <div className="filters-bar">
          <select
            value={filters.pedagogy}
            onChange={(e) =>
              setFilters((f) => ({ ...f, pedagogy: e.target.value }))
            }
          >
            <option value="">All pedagogies</option>
            <option value="content">Content</option>
            <option value="query">Query</option>
            <option value="project">Project</option>
          </select>

          <select
            value={filters.difficulty}
            onChange={(e) =>
              setFilters((f) => ({ ...f, difficulty: e.target.value }))
            }
          >
            <option value="">All difficulties</option>
            <option value="EASY">Easy</option>
            <option value="MEDIUM">Medium</option>
            <option value="HARD">Hard</option>
          </select>

          <span className="module-count">{modules.length} modules</span>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        {loading && (
          <div className="modules-grid">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="module-card skeleton" />
            ))}
          </div>
        )}

        {!loading && modules.length === 0 && (
          <div className="empty-state">
            <p>
              No modules found. Try changing the filters or seed the database.
            </p>
          </div>
        )}

        {!loading && modules.length > 0 && (
          <div className="modules-grid">
            {modules.map((mod) => (
              <div
                key={mod._id}
                className="module-card"
                onClick={() => navigate(`/modules/${mod._id}`)}
              >
                <div className="module-card-top">
                  <span className="module-pedagogy-icon">
                    {PEDAGOGY_ICON[mod.pedagogyType]}
                  </span>
                  <span
                    className="module-difficulty"
                    style={{ color: DIFFICULTY_COLOR[mod.difficulty] }}
                  >
                    {mod.difficulty}
                  </span>
                </div>
                <h3 className="module-card-title">{mod.moduleTitle}</h3>
                <div className="module-concepts">
                  {mod.concepts.slice(0, 3).map((c) => (
                    <span key={c} className="concept-tag">
                      {c}
                    </span>
                  ))}
                  {mod.concepts.length > 3 && (
                    <span className="concept-tag muted">
                      +{mod.concepts.length - 3}
                    </span>
                  )}
                </div>
                <div className="module-card-footer">
                  <span>{mod.pedagogyType}</span>
                  <span className="source-badge">{mod.source}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
