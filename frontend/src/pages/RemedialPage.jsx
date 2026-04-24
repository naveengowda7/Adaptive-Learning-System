import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { moduleApi } from "../api/modules";
import { progressApi } from "../api/progress";
import { sandboxApi } from "../api/ai";
import "./Learn.css";

const DIFF_COLOR = { EASY: "#39d98a", MEDIUM: "#ffb547", HARD: "#ff5c5c" };

function handleTabKey(e, value, onChange) {
  if (e.key !== "Tab") return;
  e.preventDefault();
  const start = e.target.selectionStart;
  const end = e.target.selectionEnd;
  const indent = "    ";
  onChange(value.substring(0, start) + indent + value.substring(end));
  requestAnimationFrame(() => {
    e.target.selectionStart = start + indent.length;
    e.target.selectionEnd = start + indent.length;
  });
}

export default function RemedialPage() {
  const { id, depth: depthParam } = useParams();
  const depth = parseInt(depthParam || "1", 10);
  const navigate = useNavigate();

  const [module, setModule] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [stage, setStage] = useState("content"); 

  const [quizAnswers, setQuizAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [result, setResult] = useState(null);
  const [questionReview, setQuestionReview] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  const [codeMap, setCodeMap] = useState({});
  const [codeResults, setCodeResults] = useState({});
  const [running, setRunning] = useState({});
  const [finishing, setFinishing] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await moduleApi.getById(id);
        if (data.success) {
          const mod = data.data.module;
          setModule(mod);
          const initial = {};
          mod.codingProblems?.forEach((p, i) => {
            initial[i] = p.starterCode;
          });
          setCodeMap(initial);
          await progressApi.startSession(id).catch(() => {});
        } else {
          setError("Remedial module not found.");
        }
      } catch {
        setError("Could not load remedial module.");
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const handleRunCode = async (probIdx) => {
    const problem = module.codingProblems[probIdx];
    const code = codeMap[probIdx] || problem.starterCode;
    setRunning((r) => ({ ...r, [probIdx]: true }));
    setCodeResults((r) => ({ ...r, [probIdx]: null }));
    try {
      const res = await sandboxApi.run("python", code, problem.testCases);
      if (res.success) setCodeResults((r) => ({ ...r, [probIdx]: res.data }));
      else setCodeResults((r) => ({ ...r, [probIdx]: { error: res.message } }));
    } catch {
      setCodeResults((r) => ({
        ...r,
        [probIdx]: { error: "Sandbox unreachable." },
      }));
    } finally {
      setRunning((r) => ({ ...r, [probIdx]: false }));
    }
  };

  const handleFinishCode = async () => {
    if (finishing) return;
    setFinishing(true);

    const allResults = [];
    module.codingProblems?.forEach((prob, i) => {
      const res = codeResults[i];
      if (res?.results) {
        res.results.forEach((tc) => {
          allResults.push({
            conceptTag: prob.conceptTag,
            passed: tc.passed,
            input: tc.input || "",
            expected: tc.expectedOutput || "",
            actual: tc.actualOutput || "",
          });
        });
      }
    });

    const totalTests = allResults.length;
    const passedTests = allResults.filter((r) => r.passed).length;
    const codeScore =
      totalTests > 0 ? Math.round((passedTests / totalTests) * 100) : null;

    if (allResults.length > 0) {
      progressApi.submitCode(id, allResults).catch(() => {});
    }

    setResult({
      passed: codeScore !== null ? codeScore >= 70 : true,
      score: codeScore,
      correct: passedTests,
      total: totalTests,
      isCodingResult: true,
    });

    setFinishing(false);
    setStage("result");
  };

  const handleSelectAnswer = (qIdx, option) => {
    if (submitted) return;
    setQuizAnswers((prev) => ({ ...prev, [qIdx]: option }));
  };

  const handleSubmitQuiz = async () => {
    if (submitting) return;
    setSubmitting(true);

    const answers = module.quiz.map((q, i) => ({
      conceptTag: q.conceptTag,
      correct: quizAnswers[i] === q.correctAnswer,
    }));

    const review = module.quiz.map((q, i) => ({
      questionNum: i + 1,
      question: q.question,
      yourAnswer: quizAnswers[i] || "No answer",
      correctAnswer: q.correctAnswer,
      correct: quizAnswers[i] === q.correctAnswer,
      conceptTag: q.conceptTag,
    }));

    try {
      const { data } = await progressApi.submitQuiz(id, answers);
      if (data.success) {
        setResult(data.data);
        setQuestionReview(review);
        setSubmitted(true);
        setStage("result");
      }
    } catch {
      setError("Failed to submit quiz. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const allAnswered =
    module?.quiz?.length > 0 &&
    Object.keys(quizAnswers).length === module.quiz.length;

  if (loading)
    return (
      <div className="learn-shell">
        <div className="learn-loading">
          <span>🧠 Loading your personalised review...</span>
        </div>
      </div>
    );

  if (error)
    return (
      <div className="learn-shell">
        <div className="alert alert-error" style={{ margin: 40 }}>
          {error}
        </div>
        <div style={{ textAlign: "center", marginTop: 16 }}>
          <button
            className="btn-secondary"
            onClick={() => navigate("/dashboard")}
          >
            ← Back to Dashboard
          </button>
        </div>
      </div>
    );

  if (!module) return null;

  const hasCode = module?.codingProblems?.length > 0;
  const steps = [
    { key: "content", label: "📖 Read" },
    ...(module.quiz?.length > 0 ? [{ key: "quiz", label: "🧠 Quiz" }] : []),
    ...(hasCode ? [{ key: "code", label: "💻 Code" }] : []),
    { key: "result", label: "✓ Done" },
  ];

  return (
    <div className="learn-shell">
      <header className="learn-header">
        <button className="back-btn" onClick={() => navigate("/dashboard")}>
          ← Dashboard
        </button>
        <div className="learn-progress-bar">
          {steps.map((step, i) => (
            <span
              key={step.key}
              style={{ display: "flex", alignItems: "center", gap: 8 }}
            >
              <span
                className="learn-progress-step"
                data-active={stage === step.key ? "true" : "false"}
              >
                {step.label}
              </span>
              {i < steps.length - 1 && (
                <span className="learn-progress-arrow">›</span>
              )}
            </span>
          ))}
        </div>
        <span
          className="module-difficulty"
          style={{ color: DIFF_COLOR[module.difficulty] }}
        >
          {module.difficulty}
        </span>
      </header>

      <div className="remedial-banner">
        <span className="remedial-banner-icon">
          {module.remedialType === "coding" ? "💻" : "🧠"}
        </span>
        <div>
          <p className="remedial-banner-title">
            {module.remedialType === "coding"
              ? "Coding Practice Module"
              : "Concept Review Module"}
          </p>
          <p className="remedial-banner-sub">
            {module.remedialType === "coding"
              ? "This module targets exactly where your code went wrong. Work through the examples and practice problems, then retry the original."
              : "This lesson re-teaches the concept from a fresh angle, addressing the specific misconceptions from your quiz. Complete it, then retry the original."}
          </p>
        </div>
      </div>

      <div className="learn-body">
        {stage === "content" && (
          <div className="learn-content">
            <p className="detail-label">// FOCUSED REVIEW</p>
            <h1 className="learn-title">{module.moduleTitle}</h1>
            <div className="learn-concepts">
              {module.concepts.map((c) => (
                <span key={c} className="concept-tag">
                  {c.replace(/_/g, " ")}
                </span>
              ))}
            </div>

            <div className="content-blocks" style={{ marginTop: 32 }}>
              {module.contentBlocks?.length === 0 && (
                <p style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>
                  Content is being prepared...
                </p>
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
                    <p className="block-explanation-note">
                      💡 {block.explanation}
                    </p>
                  )}
                </div>
              ))}
            </div>

            <div className="learn-nav">
              {module.quiz?.length > 0 ? (
                <button
                  className="btn-primary"
                  onClick={() => setStage("quiz")}
                >
                  Take the Quiz →
                </button>
              ) : hasCode ? (
                <button
                  className="btn-primary"
                  onClick={() => setStage("code")}
                >
                  Try the Code →
                </button>
              ) : (
                <button
                  className="btn-primary"
                  onClick={() => setStage("result")}
                >
                  Mark Complete →
                </button>
              )}
            </div>
          </div>
        )}

        {stage === "quiz" && (
          <div className="learn-quiz">
            <p className="detail-label">// REVIEW QUIZ</p>
            <h2 className="learn-title" style={{ fontSize: "1.4rem" }}>
              {module.moduleTitle}
            </h2>
            <p className="quiz-meta">
              {module.quiz.length} questions · Pass score: 70%
            </p>

            {module.quiz.map((q, i) => (
              <div key={i} className="quiz-q-card">
                <p className="question-num">
                  Q{i + 1}
                  <span className="concept-tag-sm" style={{ marginLeft: 8 }}>
                    {q.conceptTag?.replace(/_/g, " ")}
                  </span>
                  {submitted && (
                    <span
                      className={`q-result-badge ${questionReview[i]?.correct ? "q-correct" : "q-wrong"}`}
                    >
                      {questionReview[i]?.correct ? "✓ Correct" : "✗ Wrong"}
                    </span>
                  )}
                </p>
                <p className="question-text">{q.question}</p>
                <div className="options-list">
                  {q.options.map((opt, j) => {
                    const selected = quizAnswers[i] === opt;
                    const isCorrect = opt === q.correctAnswer;
                    let cls = "option-item";
                    if (selected && !submitted) cls += " selected";
                    if (submitted && isCorrect) cls += " correct";
                    if (submitted && selected && !isCorrect) cls += " wrong";
                    return (
                      <div
                        key={j}
                        className={cls}
                        onClick={() => handleSelectAnswer(i, opt)}
                      >
                        <span className="opt-letter">
                          {String.fromCharCode(65 + j)}
                        </span>
                        {opt}
                        {submitted && isCorrect && (
                          <span className="opt-check">✓</span>
                        )}
                        {submitted && selected && !isCorrect && (
                          <span className="opt-x">✗</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}

            {!submitted && (
              <div className="learn-nav">
                <button
                  className="btn-primary"
                  disabled={!allAnswered || submitting}
                  onClick={handleSubmitQuiz}
                >
                  {submitting
                    ? "⟳ Submitting..."
                    : allAnswered
                      ? "Submit Quiz →"
                      : `Answer all ${module.quiz.length} questions`}
                </button>
              </div>
            )}

            {submitted && (
              <div className="learn-nav">
                <button
                  className="btn-primary"
                  onClick={() => setStage("result")}
                >
                  See Results →
                </button>
              </div>
            )}
          </div>
        )}

        {stage === "code" &&
          (() => {
            const everythingPassed =
              module.codingProblems.length > 0 &&
              module.codingProblems.every(
                (_, i) => codeResults[i]?.allPassed === true,
              );
            const hasRun = Object.keys(codeResults).length > 0;

            return (
              <div className="learn-code-stage">
                <p className="detail-label">// CODING PRACTICE</p>
                <h2 className="learn-title" style={{ fontSize: "1.4rem" }}>
                  {module.codingProblems.length} Practice Problem
                  {module.codingProblems.length > 1 ? "s" : ""}
                </h2>
                <p
                  style={{
                    color: "var(--text-secondary)",
                    fontSize: "0.82rem",
                    marginBottom: 24,
                  }}
                >
                  Run your code against the tests. Fix errors and try again. Ask
                  for help if you're stuck.
                </p>

                {module.codingProblems.map((prob, i) => {
                  const res = codeResults[i];
                  const allPassed = res?.allPassed;
                  return (
                    <div key={i} className="code-problem-card">
                      <div className="code-problem-header">
                        <h3 className="prob-title">{prob.title}</h3>
                        <span className="concept-tag-sm">
                          {prob.conceptTag?.replace(/_/g, " ")}
                        </span>
                      </div>
                      <p className="prob-desc">{prob.description}</p>
                      <div className="editor-wrap">
                        <div className="editor-toolbar">
                          <span className="editor-lang">python</span>
                          <button
                            className="btn-reset-code"
                            onClick={() =>
                              setCodeMap((m) => ({
                                ...m,
                                [i]: prob.starterCode,
                              }))
                            }
                          >
                            ↺ Reset
                          </button>
                        </div>
                        <textarea
                          className="code-editor"
                          value={codeMap[i] || prob.starterCode}
                          onChange={(e) =>
                            setCodeMap((m) => ({ ...m, [i]: e.target.value }))
                          }
                          spellCheck={false}
                          rows={Math.max(
                            8,
                            (codeMap[i] || prob.starterCode).split("\n")
                              .length + 2,
                          )}
                        />
                      </div>
                      <button
                        className={`btn-run ${running[i] ? "running" : ""}`}
                        onClick={() => handleRunCode(i)}
                        disabled={running[i]}
                      >
                        {running[i] ? "⟳ Running..." : "▶ Run Code"}
                      </button>
                      {res && !res.error && (
                        <div className="code-results">
                          <p className="results-label">
                            {allPassed
                              ? "✓ All tests passed!"
                              : `${res.results.filter((r) => r.passed).length}/${res.results.length} tests passed`}
                          </p>
                          {res.results.map((tc, j) => (
                            <div
                              key={j}
                              className={`test-result ${tc.passed ? "pass" : "fail"}`}
                            >
                              <span className="tc-status">
                                {tc.passed ? "✓" : "✗"}
                              </span>
                              <div className="tc-detail">
                                <span className="tc-input">
                                  Input: <code>{tc.input}</code>
                                </span>
                                <span className="tc-expected">
                                  Expected: <code>{tc.expectedOutput}</code>
                                </span>
                                {!tc.passed && (
                                  <span className="tc-got">
                                    Got:{" "}
                                    <code>{tc.actualOutput || "Error"}</code>
                                  </span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                      {res?.error && (
                        <div
                          className="alert alert-error"
                          style={{ marginTop: 12 }}
                        >
                          {res.error}
                        </div>
                      )}
                    </div>
                  );
                })}

                <div
                  className="learn-nav"
                  style={{
                    flexDirection: "column",
                    gap: 12,
                    alignItems: "stretch",
                  }}
                >
                  {everythingPassed && (
                    <button className="btn-primary" onClick={handleFinishCode}>
                      Complete Practice →
                    </button>
                  )}

                  {hasRun && !everythingPassed && (
                    <button
                      className="btn-help"
                      disabled={finishing}
                      onClick={async () => {
                        if (finishing) return;
                        setFinishing(true);
                        try {
                          const allResults = [];
                          module.codingProblems.forEach((prob, i) => {
                            const res = codeResults[i];
                            const userCode = codeMap[i] || prob.starterCode;
                            if (res?.results) {
                              res.results.forEach((tc) => {
                                allResults.push({
                                  conceptTag: prob.conceptTag,
                                  passed: tc.passed,
                                  input: tc.input || "",
                                  expected: tc.expectedOutput || "",
                                  actual: tc.actualOutput || "",
                                  userCode,
                                });
                              });
                            } else if (res?.error) {
                              allResults.push({
                                conceptTag: prob.conceptTag,
                                passed: false,
                                input: "",
                                expected: "",
                                actual: res.error,
                                userCode,
                              });
                            }
                          });
                          const { data } = await progressApi.submitCode(
                            id,
                            allResults,
                            depth + 1,
                          );
                          if (data.success && data.data.remedialModuleId) {
                            navigate(
                              `/remedial/${data.data.remedialModuleId}/${depth + 1}`,
                            );
                            return;
                          }
                        } catch (err) {
                          console.warn("Code submit failed:", err.message);
                        }
                        setFinishing(false);
                      }}
                    >
                      {finishing
                        ? "⟳ Finding deeper help..."
                        : "🆘 I still need help →"}
                    </button>
                  )}
                </div>
              </div>
            );
          })()}

        {stage === "result" && (
          <div className="learn-result">
            <span className="result-badge">{result?.passed ? "🎉" : "📚"}</span>
            <h2 className="result-title">
              {result?.passed ? "Practice Complete!" : "Keep Practising"}
            </h2>

            {result?.isCodingResult && result?.total > 0 && (
              <p className="result-score">
                Tests passed:{" "}
                <strong>
                  {result.correct}/{result.total}
                </strong>
                {result.score !== null && (
                  <>
                    {" "}
                    · Score: <strong>{result.score}%</strong>
                  </>
                )}
              </p>
            )}

            {!result?.isCodingResult && result?.total > 0 && (
              <p className="result-score">
                Score: <strong>{result.score}%</strong> ({result.correct}/
                {result.total} correct)
              </p>
            )}

            <p className="result-sub">
              {result?.passed
                ? "Great work — you're ready to go back and retry the original module."
                : result?.isCodingResult
                  ? "Some tests didn't pass yet. Review the examples and try the problems again."
                  : "No worries. Review the content again and give the quiz another shot."}
            </p>

            {questionReview.length > 0 && (
              <div className="question-breakdown">
                <p className="detail-label">// QUESTION BREAKDOWN</p>
                {questionReview.map((q, i) => (
                  <div
                    key={i}
                    className={`breakdown-row ${q.correct ? "b-correct" : "b-wrong"}`}
                  >
                    <span className="b-num">Q{q.questionNum}</span>
                    <div className="b-detail">
                      <p className="b-question">{q.question}</p>
                      <p className="b-your">
                        Your answer:{" "}
                        <span
                          className={
                            q.correct ? "b-ans-correct" : "b-ans-wrong"
                          }
                        >
                          {q.yourAnswer}
                        </span>
                      </p>
                      {!q.correct && (
                        <p className="b-correct-ans">
                          Correct answer:{" "}
                          <span className="b-ans-correct">
                            {q.correctAnswer}
                          </span>
                        </p>
                      )}
                    </div>
                    <span className="b-icon">{q.correct ? "✓" : "✗"}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="result-actions">
              {!result?.passed && (
                <button
                  className="btn-secondary"
                  onClick={() => {
                    if (result?.isCodingResult) {
                      setStage("code");
                      setResult(null);
                      setCodeResults({});
                    } else {
                      setStage("content");
                      setQuizAnswers({});
                      setSubmitted(false);
                      setResult(null);
                      setQuestionReview([]);
                    }
                  }}
                >
                  {result?.isCodingResult
                    ? "Try Again →"
                    : "Review Content Again"}
                </button>
              )}
              <button
                className="btn-primary"
                onClick={() => navigate("/dashboard")}
              >
                {result?.passed ? "Back to Dashboard →" : "Back to Dashboard"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
