import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { moduleApi } from "../api/modules";
import { progressApi } from "../api/progress";
import { sandboxApi } from "../api/ai";
import { dialogueApi } from "../api/dialogue";
import "./Learn.css";
import "./Query.css";

const DIFF_COLOR = { EASY: "#39d98a", MEDIUM: "#ffb547", HARD: "#ff5c5c" };

function handleTabKey(e, value, onChange) {
  if (e.key !== "Tab") return;
  e.preventDefault();
  const start = e.target.selectionStart;
  const end = e.target.selectionEnd;
  const indent = "    ";
  const newVal = value.substring(0, start) + indent + value.substring(end);
  onChange(newVal);
  requestAnimationFrame(() => {
    e.target.selectionStart = start + indent.length;
    e.target.selectionEnd = start + indent.length;
  });
}

export default function LearnPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [module, setModule] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [stage, setStage] = useState("content"); // content | quiz | code | result

  const [quizAnswers, setQuizAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [result, setResult] = useState(null);
  const [questionReview, setQuestionReview] = useState([]); // per-question breakdown

  const [codeMap, setCodeMap] = useState({});
  const [codeResults, setCodeResults] = useState({});
  const [running, setRunning] = useState({});

  const [remedialModuleId, setRemedialModuleId] = useState(null); // theory
  const [codeRemedialModuleId, setCodeRemedialModuleId] = useState(null); // coding
  const [codeRemediating, setCodeRemediating] = useState(false);

  const startedRef = useRef(false);

  const [aiHelpOpen, setAiHelpOpen] = useState(false);
  const [aiHelpMessages, setAiHelpMessages] = useState([]);
  const [aiHelpInput, setAiHelpInput] = useState("");
  const [aiHelpSending, setAiHelpSending] = useState(false);
  const aiHelpBottomRef = useRef(null);

  const [dialogueOpen, setDialogueOpen] = useState(false);
  const [panelMessages, setPanelMessages] = useState([]);
  const [panelInput, setPanelInput] = useState("");
  const [panelSending, setPanelSending] = useState(false);
  const [panelExchanges, setPanelExchanges] = useState(0);
  const panelBottomRef = useRef(null);

  useEffect(() => {
    setModule(null);
    setLoading(true);
    setError("");
    setStage("content");
    setQuizAnswers({});
    setSubmitted(false);
    setResult(null);
    setQuestionReview([]);
    setCodeMap({});
    setCodeResults({});
    setRunning({});
    setRemedialModuleId(null);
    setCodeRemedialModuleId(null);
    setCodeRemediating(false);
    startedRef.current = false;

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
          if (!startedRef.current) {
            startedRef.current = true;
            await progressApi.startSession(id).catch(() => {});
          }
        }
      } catch {
        setError("Module not found.");
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const handleSelectAnswer = (qIdx, option) => {
    if (submitted) return;
    setQuizAnswers((prev) => ({ ...prev, [qIdx]: option }));
  };

  const handleSubmitQuiz = async () => {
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

        const hasCode = module?.codingProblems?.length > 0;
        if (data.data.passed && hasCode) {
          setStage("code");
        } else if (data.data.passed) {
          setStage("result");
        }

        if (data.data.remedialModuleId) {
          setRemedialModuleId(data.data.remedialModuleId);
          if (data.data.remedialDecision === "remediate") {
            setTimeout(() => {
              navigate(`/remedial/${data.data.remedialModuleId}`);
            }, 1500); 
          }
        }
      }
    } catch {
      setError("Failed to submit quiz. Try again.");
    }
  };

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
        [probIdx]: { error: "Sandbox unreachable. Is it running?" },
      }));
    } finally {
      setRunning((r) => ({ ...r, [probIdx]: false }));
    }
  };

  const handlePanelSend = async () => {
    if (!panelInput.trim() || panelSending || !module) return;
    const msg = panelInput.trim();
    setPanelInput("");
    setPanelSending(true);
    const updated = [...panelMessages, { role: "user", content: msg }];
    setPanelMessages(updated);
    try {
      const { data } = await dialogueApi.sendMessage(
        id,
        msg,
        panelMessages.map((m) => ({ role: m.role, content: m.content })),
        panelExchanges,
      );
      if (data.success) {
        setPanelMessages((prev) => [
          ...prev,
          { role: "assistant", content: data.data.response },
        ]);
        setPanelExchanges((prev) => prev + 1);
      }
    } catch {
      setPanelMessages((prev) => [
        ...prev,
        { role: "assistant", content: "Something went wrong. Try again." },
      ]);
    } finally {
      setPanelSending(false);
    }
  };

  const handleAiHelpSend = async () => {
    if (!aiHelpInput.trim() || aiHelpSending || !module) return;
    const msg = aiHelpInput.trim();
    setAiHelpInput("");
    setAiHelpSending(true);
    const updated = [...aiHelpMessages, { role: "user", content: msg }];
    setAiHelpMessages(updated);
    try {
      const { data } = await dialogueApi.sendMessage(
        id,
        msg,
        aiHelpMessages.map((m) => ({ role: m.role, content: m.content })),
        aiHelpMessages.filter((m) => m.role === "user").length,
      );
      if (data.success) {
        setAiHelpMessages((prev) => [
          ...prev,
          { role: "assistant", content: data.data.response },
        ]);
      }
    } catch {
      setAiHelpMessages((prev) => [
        ...prev,
        { role: "assistant", content: "Something went wrong. Try again." },
      ]);
    } finally {
      setAiHelpSending(false);
    }
  };

  const allAnswered =
    module?.quiz?.length > 0 &&
    Object.keys(quizAnswers).length === module.quiz.length;
  const hasCode = module?.codingProblems?.length > 0;
  const nextAfterContent =
    module?.quiz?.length > 0 ? "quiz" : hasCode ? "code" : "result";

  if (loading)
    return (
      <div className="learn-shell">
        <div className="learn-loading">Loading module...</div>
      </div>
    );
  if (error)
    return (
      <div className="learn-shell">
        <div className="alert alert-error" style={{ margin: 40 }}>
          {error}
        </div>
      </div>
    );
  if (!module) return null;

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

      <div className="learn-body">
        {stage === "content" && (
          <div className="learn-content">
            <p className="detail-label">
              // {module.pedagogyType.toUpperCase()}
            </p>
            <h1 className="learn-title">{module.moduleTitle}</h1>
            <div className="learn-concepts">
              {module.concepts.map((c) => (
                <span key={c} className="concept-tag">
                  {c}
                </span>
              ))}
            </div>
            <div className="content-blocks" style={{ marginTop: 32 }}>
              {module.contentBlocks?.length === 0 && (
                <p style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>
                  No content yet for this module.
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
              <button
                className="btn-primary"
                onClick={() => setStage(nextAfterContent)}
              >
                {nextAfterContent === "quiz"
                  ? "Take the Quiz →"
                  : nextAfterContent === "code"
                    ? "Try the Code →"
                    : "Mark Complete →"}
              </button>
            </div>
          </div>
        )}

        {stage === "quiz" && (
          <div className="learn-quiz">
            <p className="detail-label">// QUIZ</p>
            <h2 className="learn-title" style={{ fontSize: "1.4rem" }}>
              {module.moduleTitle}
            </h2>
            <p className="quiz-meta">
              {module.quiz.length} questions · Pass score: 70%
            </p>

            {module.quiz.map((q, i) => (
              <div key={i} className="quiz-q-card">
                <p className="question-num">
                  Q{i + 1}{" "}
                  <span className="concept-tag-sm">{q.conceptTag}</span>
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
                  disabled={!allAnswered}
                  onClick={handleSubmitQuiz}
                >
                  {allAnswered
                    ? "Submit Quiz →"
                    : `Answer all ${module.quiz.length} questions`}
                </button>
              </div>
            )}

            {submitted && result && !result.passed && (
              <div className="quiz-fail-panel">
                <div className="quiz-fail-header">
                  <span className="fail-icon">
                    {result.retryRecommended ? "💪" : "📚"}
                  </span>
                  <div>
                    <p className="fail-title">
                      Score: {result.score}% — Need 70% to pass
                    </p>
                    <p className="fail-sub">
                      {result.correct}/{result.total} correct
                      {result.retryRecommended ? (
                        " · BKT says your knowledge is solid — this was likely a slip"
                      ) : result.remediationPlan?.root_causes?.length > 0 ? (
                        <>
                          {" "}
                          · Root cause:{" "}
                          <strong>
                            {result.remediationPlan.root_causes
                              .join(", ")
                              .replace(/_/g, " ")}
                          </strong>
                        </>
                      ) : null}
                    </p>
                  </div>
                </div>

                {result.retryRecommended && (
                  <div
                    className="remedial-notice"
                    style={{
                      margin: "16px 0 0",
                      borderColor: "rgba(57,217,138,0.4)",
                      background: "rgba(57,217,138,0.07)",
                    }}
                  >
                    <span className="remedial-icon">🎯</span>
                    <div>
                      <p className="remedial-title">
                        You're closer than you think
                      </p>
                      <p className="remedial-text">
                        Our model estimates your actual pass probability at{" "}
                        {Math.round((result.predictedRetryProb || 0) * 100)}% —
                        well above the threshold. Review the content briefly and
                        retry. No remediation needed.
                      </p>
                    </div>
                  </div>
                )}

                {!result.retryRecommended && result.remedialInserted && (
                  <div
                    className="remedial-notice"
                    style={{ margin: "16px 0 0" }}
                  >
                    <span className="remedial-icon">🧠</span>
                    <div>
                      <p className="remedial-title">
                        Personalised review module created
                      </p>
                      <p className="remedial-text">
                        Our model detected a genuine knowledge gap (severity:{" "}
                        {result.remediationPlan?.severity || "moderate"}). A
                        targeted lesson has been added to your path — study it,
                        then retry this quiz.
                      </p>
                    </div>
                  </div>
                )}

                <div className="learn-nav" style={{ marginTop: 20, gap: 12 }}>
                  {result.retryRecommended ? (
                    <button
                      className="btn-primary"
                      onClick={() => {
                        setStage("content");
                        setQuizAnswers({});
                        setSubmitted(false);
                        setResult(null);
                        setQuestionReview([]);
                      }}
                    >
                      Review Content & Retry →
                    </button>
                  ) : remedialModuleId ? (
                    <button
                      className="btn-primary"
                      onClick={() => navigate(`/remedial/${remedialModuleId}`)}
                    >
                      📚 Study Personalised Review →
                    </button>
                  ) : result.remedialDecision === "remediate" &&
                    !remedialModuleId ? (
                    
                    <button
                      className="btn-primary"
                      onClick={() => navigate("/dashboard")}
                    >
                      📚 Check Dashboard for Your Review Module →
                    </button>
                  ) : (
                    <button
                      className="btn-primary"
                      onClick={() => {
                        setStage("content");
                        setQuizAnswers({});
                        setSubmitted(false);
                        setResult(null);
                        setQuestionReview([]);
                      }}
                    >
                      Review Content
                    </button>
                  )}
                  <button
                    className="btn-secondary"
                    onClick={() => navigate("/dashboard")}
                  >
                    Back to Dashboard
                  </button>
                </div>
              </div>
            )}

            {submitted && result?.passed && hasCode && (
              <div className="learn-nav" style={{ marginTop: 24 }}>
                <button
                  className="btn-primary"
                  onClick={() => setStage("code")}
                >
                  Try the Code →
                </button>
              </div>
            )}

            {submitted && result?.passed && !hasCode && (
              <div className="learn-nav" style={{ marginTop: 24 }}>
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
                <p className="detail-label">// CODING CHALLENGES</p>
                <h2 className="learn-title" style={{ fontSize: "1.4rem" }}>
                  {module.codingProblems.length} Problem
                  {module.codingProblems.length > 1 ? "s" : ""}
                </h2>

                {module.codingProblems.map((prob, i) => {
                  const res = codeResults[i];
                  const allPassed = res?.allPassed;
                  return (
                    <div key={i} className="code-problem-card">
                      <div className="code-problem-header">
                        <h3 className="prob-title">{prob.title}</h3>
                        <span className="concept-tag-sm">
                          {prob.conceptTag}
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
                  {hasRun && (
                    <button
                      className="btn-help"
                      onClick={() => setAiHelpOpen(true)}
                    >
                      💬 AI Help — Ask about this problem
                    </button>
                  )}

                  {everythingPassed && (
                    <button
                      className="btn-primary"
                      onClick={() => setStage("result")}
                    >
                      Continue →
                    </button>
                  )}

                  {hasRun && !everythingPassed && (
                    <button
                      className="btn-help"
                      disabled={codeRemediating}
                      onClick={async () => {
                        if (codeRemediating) return;
                        setCodeRemediating(true);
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
                          );
                          if (data.success) {
                            if (data.data.codeDecision === "skip") {
                              setError(
                                "💡 Our model says your understanding is strong — this looks like a small syntax slip. Look carefully at your code and try again!",
                              );
                              setCodeRemediating(false);
                              return;
                            }
                            if (data.data.remedialModuleId) {
                              navigate(
                                `/remedial/${data.data.remedialModuleId}`,
                              );
                              return;
                            }
                          }
                        } catch (err) {
                          console.warn("Code submit failed:", err.message);
                        }
                        setCodeRemediating(false);
                      }}
                    >
                      {codeRemediating
                        ? "⟳ Finding the right help..."
                        : "🆘 I need help →"}
                    </button>
                  )}
                </div>
              </div>
            );
          })()}

        {aiHelpOpen && (
          <div
            className="dialogue-panel-overlay"
            onClick={(e) => {
              if (e.target === e.currentTarget) setAiHelpOpen(false);
            }}
          >
            <div className="dialogue-panel">
              <div className="dialogue-panel-header">
                <span className="dialogue-panel-title">
                  💬 AI Help — {module?.moduleTitle}
                </span>
                <button
                  className="dialogue-panel-close"
                  onClick={() => setAiHelpOpen(false)}
                >
                  ✕
                </button>
              </div>
              <div className="dialogue-panel-chat">
                {aiHelpMessages.length === 0 && (
                  <p
                    style={{
                      color: "var(--text-muted)",
                      fontSize: "0.82rem",
                      textAlign: "center",
                      marginTop: 40,
                    }}
                  >
                    Stuck on the code? Ask me anything about this problem.
                  </p>
                )}
                {aiHelpMessages.map((msg, i) => (
                  <div
                    key={i}
                    className={`chat-bubble ${msg.role === "user" ? "bubble-user" : "bubble-system"}`}
                  >
                    <div className="bubble-avatar">
                      {msg.role === "user" ? "👤" : "🤖"}
                    </div>
                    <div className="bubble-content">
                      <p className="bubble-text">{msg.content}</p>
                    </div>
                  </div>
                ))}
                {aiHelpSending && (
                  <div className="chat-bubble bubble-system">
                    <div className="bubble-avatar">🤖</div>
                    <div className="bubble-content">
                      <div className="typing-indicator">
                        <span />
                        <span />
                        <span />
                      </div>
                    </div>
                  </div>
                )}
                <div ref={aiHelpBottomRef} />
              </div>
              <div className="dialogue-panel-input">
                <textarea
                  className="chat-input"
                  value={aiHelpInput}
                  onChange={(e) => setAiHelpInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleAiHelpSend();
                    }
                  }}
                  placeholder="Ask about the coding problem... (Enter to send)"
                  rows={2}
                  disabled={aiHelpSending}
                />
                <button
                  className="chat-send-btn"
                  onClick={handleAiHelpSend}
                  disabled={!aiHelpInput.trim() || aiHelpSending}
                >
                  {aiHelpSending ? "⟳" : "↑"}
                </button>
              </div>
            </div>
          </div>
        )}

        {stage === "result" && (
          <div className="learn-result">
            <span className="result-badge">{result?.passed ? "🎉" : "📚"}</span>
            <h2 className="result-title">
              {result?.passed
                ? "Module Complete!"
                : result?.total > 0
                  ? "Keep Practising"
                  : "Good Work!"}
            </h2>
            {result?.total > 0 && (
              <p className="result-score">
                Quiz score: <strong>{result.score}%</strong> ({result.correct}/
                {result.total} correct)
              </p>
            )}
            <p className="result-sub">
              {result?.passed
                ? "Great work. Your learning path has been advanced."
                : result?.total > 0
                  ? "You need 70% to pass. Review the content and try again."
                  : "You passed all the coding challenges. Well done!"}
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

            {result?.overallMastery > 0 && (
              <div className="result-mastery">
                <p className="detail-label">// OVERALL MASTERY</p>
                <div className="mastery-bar-wrap">
                  <div className="mastery-bar-track">
                    <div
                      className="mastery-bar-fill"
                      style={{
                        width: `${Math.round((result.overallMastery || 0) * 100)}%`,
                      }}
                    />
                  </div>
                  <span className="mastery-bar-pct">
                    {Math.round((result.overallMastery || 0) * 100)}%
                  </span>
                </div>
              </div>
            )}

            <div className="result-actions">
              <button
                className="btn-primary"
                onClick={() => navigate("/dashboard")}
              >
                {result?.passed ? "Next Module →" : "Back to Dashboard"}
              </button>
            </div>
          </div>
        )}
      </div>
      <button
        className="floating-dialogue-btn"
        onClick={() => {
          if (!dialogueOpen && panelMessages.length === 0 && module) {
            dialogueApi
              .start(id)
              .then(({ data }) => {
                if (data.success) {
                  setPanelMessages([
                    { role: "assistant", content: data.data.opening },
                  ]);
                }
              })
              .catch(() => {});
          }
          setDialogueOpen((prev) => !prev);
        }}
      >
        💬 Ask a question
      </button>

      {dialogueOpen && (
        <div
          className="dialogue-panel-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDialogueOpen(false);
          }}
        >
          <div className="dialogue-panel">
            <div className="dialogue-panel-header">
              <span className="dialogue-panel-title">
                💬 Ask anything about this module
              </span>
              <button
                className="dialogue-panel-close"
                onClick={() => setDialogueOpen(false)}
              >
                ✕
              </button>
            </div>
            <div className="dialogue-panel-chat">
              {panelMessages.length === 0 && (
                <p
                  style={{
                    color: "var(--text-muted)",
                    fontSize: "0.82rem",
                    textAlign: "center",
                    marginTop: 40,
                  }}
                >
                  Ask any question about the content you're learning.
                </p>
              )}
              {panelMessages.map((msg, i) => (
                <div
                  key={i}
                  className={`chat-bubble ${msg.role === "user" ? "bubble-user" : "bubble-system"}`}
                >
                  <div className="bubble-avatar">
                    {msg.role === "user" ? "👤" : "🤖"}
                  </div>
                  <div className="bubble-content">
                    <p className="bubble-text">{msg.content}</p>
                  </div>
                </div>
              ))}
              {panelSending && (
                <div className="chat-bubble bubble-system">
                  <div className="bubble-avatar">🤖</div>
                  <div className="bubble-content">
                    <div className="typing-indicator">
                      <span />
                      <span />
                      <span />
                    </div>
                  </div>
                </div>
              )}
              <div ref={panelBottomRef} />
            </div>
            <div className="dialogue-panel-input">
              <textarea
                className="chat-input"
                value={panelInput}
                onChange={(e) => setPanelInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handlePanelSend();
                  }
                }}
                placeholder="Ask a question... (Enter to send)"
                rows={2}
                disabled={panelSending}
              />
              <button
                className="chat-send-btn"
                onClick={handlePanelSend}
                disabled={!panelInput.trim() || panelSending}
              >
                {panelSending ? "⟳" : "↑"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
