import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { moduleApi } from "../api/modules";
import "./Modules.css";

const DIFFICULTY_COLOR = {
  EASY: "#39d98a",
  MEDIUM: "#ffb547",
  HARD: "#ff5c5c",
};

export default function ModuleDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [module, setModule] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("content"); // content | quiz | code

  useEffect(() => {
    (async () => {
      try {
        const { data } = await moduleApi.getById(id);
        if (data.success) setModule(data.data.module);
      } catch (err) {
        setError(err.response?.data?.message || "Module not found");
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  if (loading)
    return (
      <div className="modules-shell">
        <div className="detail-loading">Loading module...</div>
      </div>
    );
  if (error)
    return (
      <div className="modules-shell">
        <div className="alert alert-error" style={{ margin: "40px" }}>
          {error}
        </div>
      </div>
    );
  if (!module) return null;

  return (
    <div className="modules-shell">
      <header className="modules-header">
        <button className="back-btn" onClick={() => navigate("/modules")}>
          ← Modules
        </button>
        <span className="modules-title">// MODULE DETAIL</span>
        <span
          className="module-difficulty"
          style={{ color: DIFFICULTY_COLOR[module.difficulty] }}
        >
          {module.difficulty}
        </span>
      </header>

      <div className="detail-body">
        <div className="detail-heading">
          <p className="detail-label">// {module.pedagogyType.toUpperCase()}</p>
          <h1 className="detail-title">{module.moduleTitle}</h1>
          <div className="module-concepts" style={{ marginTop: 12 }}>
            {module.concepts.map((c) => (
              <span key={c} className="concept-tag">
                {c}
              </span>
            ))}
          </div>
        </div>

        <div className="tab-bar">
          {["content", "quiz", "code"].map((t) => (
            <button
              key={t}
              className={`tab-btn ${tab === t ? "active" : ""}`}
              onClick={() => setTab(t)}
            >
              {t === "content"
                ? "📖 Content"
                : t === "quiz"
                  ? "🧠 Quiz"
                  : "💻 Code"}
              <span className="tab-count">
                {t === "content"
                  ? module.contentBlocks?.length
                  : t === "quiz"
                    ? module.quiz?.length
                    : module.codingProblems?.length}
              </span>
            </button>
          ))}
        </div>

        {tab === "content" && (
          <div className="content-blocks">
            {module.contentBlocks?.length === 0 && (
              <p className="empty-tab">No content blocks yet.</p>
            )}
            {module.contentBlocks?.map((block, i) => (
              <div key={i} className={`content-block block-${block.type}`}>
                <span className="block-type-badge">{block.type}</span>
                {block.text && <p className="block-text">{block.text}</p>}
                {block.code && (
                  <pre className="block-code">
                    <code>{block.code}</code>
                  </pre>
                )}
                {block.explanation && (
                  <p className="block-explanation">💡 {block.explanation}</p>
                )}
              </div>
            ))}
          </div>
        )}

        {tab === "quiz" && (
          <div className="quiz-preview">
            {module.quiz?.length === 0 && (
              <p className="empty-tab">No quiz questions yet.</p>
            )}
            {module.quiz?.map((q, i) => (
              <div key={i} className="quiz-question-preview">
                <p className="question-num">Q{i + 1}</p>
                <p className="question-text">{q.question}</p>
                <div className="options-grid">
                  {q.options.map((opt, j) => (
                    <div
                      key={j}
                      className={`option-item ${opt === q.correctAnswer ? "correct" : ""}`}
                    >
                      {opt === q.correctAnswer && (
                        <span className="correct-marker">✓</span>
                      )}
                      {opt}
                    </div>
                  ))}
                </div>
                <span className="concept-tag" style={{ marginTop: 8 }}>
                  {q.conceptTag}
                </span>
              </div>
            ))}
          </div>
        )}

        {tab === "code" && (
          <div className="code-preview">
            {module.codingProblems?.length === 0 && (
              <p className="empty-tab">No coding problems yet.</p>
            )}
            {module.codingProblems?.map((prob, i) => (
              <div key={i} className="coding-problem-preview">
                <h3 className="prob-title">{prob.title}</h3>
                <p className="prob-desc">{prob.description}</p>
                <pre className="block-code">
                  <code>{prob.starterCode}</code>
                </pre>
                <div className="test-cases">
                  <p className="test-cases-label">// TEST CASES</p>
                  {prob.testCases.map((tc, j) => (
                    <div key={j} className="test-case">
                      <span className="tc-input">input: {tc.input}</span>
                      <span className="tc-arrow">→</span>
                      <span className="tc-output">{tc.expectedOutput}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
