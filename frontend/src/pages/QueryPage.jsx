import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { moduleApi } from "../api/modules";
import { dialogueApi } from "../api/dialogue";
import { progressApi } from "../api/progress";
import { sandboxApi } from "../api/ai";
import "./Query.css";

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

export default function QueryPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [module, setModule] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [stage, setStage] = useState("dialogue"); 

  const [messages, setMessages] = useState([]); 
  const [userInput, setUserInput] = useState("");
  const [sending, setSending] = useState(false);
  const [exchangeCount, setExchangeCount] = useState(0);
  const [currentPL, setCurrentPL] = useState(0.15);
  const [readyForQuiz, setReadyForQuiz] = useState(false);
  const [concept, setConcept] = useState("");

  const [quizQuestions, setQuizQuestions] = useState([]);
  const [quizAnswers, setQuizAnswers] = useState({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [quizResult, setQuizResult] = useState(null);
  const [quizReview, setQuizReview] = useState([]);
  const [loadingQuiz, setLoadingQuiz] = useState(false);

  const [codeMap, setCodeMap] = useState({});
  const [codeResults, setCodeResults] = useState({});
  const [running, setRunning] = useState({});
  const [codeRemediating, setCodeRemediating] = useState(false);

  const bottomRef = useRef(null);
  const inputRef = useRef(null);
  const startedRef = useRef(false);

  useEffect(() => {
    setModule(null);
    setLoading(true);
    setError("");
    setMessages([]);
    setUserInput("");
    setSending(false);
    setExchangeCount(0);
    setReadyForQuiz(false);
    setQuizQuestions([]);
    setQuizAnswers({});
    setQuizSubmitted(false);
    setQuizResult(null);
    setQuizReview([]);
    setCodeMap({});
    setCodeResults({});
    setRunning({});
    startedRef.current = false;

    (async () => {
      try {
        const [modRes, dialogueRes] = await Promise.all([
          moduleApi.getById(id),
          dialogueApi.start(id),
        ]);

        if (modRes.data.success) {
          const mod = modRes.data.module || modRes.data.data?.module;
          setModule(mod);
          const initial = {};
          mod?.codingProblems?.forEach((p, i) => {
            initial[i] = p.starterCode;
          });
          setCodeMap(initial);
          await progressApi.startSession(id).catch(() => {});
        }

        if (dialogueRes.data.success) {
          const d = dialogueRes.data.data;
          setConcept(d.concept);
          setCurrentPL(d.bktKnowledge);
          setMessages([
            {
              role: "assistant",
              content: d.opening,
              meta: { type: "opening" },
            },
          ]);
        }
      } catch {
        setError("Could not load module.");
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  const handleSend = async () => {
    if (!userInput.trim() || sending) return;

    const msg = userInput.trim();
    setUserInput("");
    setSending(true);

    const updatedHistory = [
      ...messages.map((m) => ({ role: m.role, content: m.content })),
      { role: "user", content: msg },
    ];
    setMessages((prev) => [...prev, { role: "user", content: msg }]);

    try {
      const { data } = await dialogueApi.sendMessage(
        id,
        msg,
        messages.map((m) => ({ role: m.role, content: m.content })),
        exchangeCount,
      );

      if (data.success) {
        const d = data.data;
        setCurrentPL(d.estimatedPL);
        setExchangeCount((prev) => prev + 1);

        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content: d.response,
            meta: {
              showsUnderstanding: d.showsUnderstanding,
              stuck: d.stuck,
              pl: d.estimatedPL,
            },
          },
        ]);

        if (d.readyForCheckpoint && !readyForQuiz) {
          setReadyForQuiz(true);
          setTimeout(() => {
            setMessages((prev) => [
              ...prev,
              {
                role: "assistant",
                content:
                  "You've built up solid understanding through our conversation 🎯 Ready to test what you've learned with a short checkpoint quiz? It's only 3 questions and the pass mark is 60%.",
                meta: { type: "checkpoint_nudge" },
              },
            ]);
          }, 800);
        }
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "Something went wrong. Please try again.",
          meta: { type: "error" },
        },
      ]);
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleStartQuiz = async () => {
    setLoadingQuiz(true);
    try {
      const { data } = await dialogueApi.getCheckpoint(
        id,
        messages.map((m) => ({ role: m.role, content: m.content })),
      );
      if (data.success) {
        const normalised = (data.data.questions || []).map((q) => {
          const letterMap = { A: 0, B: 1, C: 2, D: 3 };
          const idx = letterMap[q.correctAnswer?.trim()?.toUpperCase()];
          if (idx !== undefined && q.options?.[idx]) {
            return { ...q, correctAnswer: q.options[idx] };
          }
          return q;
        });
        setQuizQuestions(normalised);
        setStage("quiz");
      }
    } catch {
      setError("Could not generate checkpoint quiz. Try again.");
    } finally {
      setLoadingQuiz(false);
    }
  };

  const handleSubmitQuiz = async () => {
    const answers = quizQuestions.map((q, i) => ({
      conceptTag: q.conceptTag || concept,
      correct: quizAnswers[i] === q.correctAnswer,
    }));

    const review = quizQuestions.map((q, i) => ({
      questionNum: i + 1,
      question: q.question,
      yourAnswer: quizAnswers[i] || "No answer",
      correctAnswer: q.correctAnswer,
      correct: quizAnswers[i] === q.correctAnswer,
    }));

    try {
      const { data } = await dialogueApi.submitCheckpoint(id, answers);
      if (data.success) {
        setQuizResult(data.data);
        setQuizReview(review);
        setQuizSubmitted(true);

        if (data.data.passed && data.data.hasCode) {
          setStage("code");
        } else if (data.data.passed) {
          setStage("result");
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
        [probIdx]: { error: "Sandbox unreachable." },
      }));
    } finally {
      setRunning((r) => ({ ...r, [probIdx]: false }));
    }
  };

  const hasCode = module?.codingProblems?.length > 0;
  const steps = [
    { key: "dialogue", label: "💬 Dialogue" },
    { key: "quiz", label: "🧠 Quiz" },
    ...(hasCode ? [{ key: "code", label: "💻 Code" }] : []),
    { key: "result", label: "✓ Done" },
  ];

  const allAnswered =
    quizQuestions.length > 0 &&
    Object.keys(quizAnswers).length === quizQuestions.length;

  const everythingPassed =
    hasCode &&
    module.codingProblems.length > 0 &&
    module.codingProblems.every((_, i) => codeResults[i]?.allPassed === true);
  const hasRun = Object.keys(codeResults).length > 0;

  if (loading)
    return (
      <div className="query-shell">
        <div className="learn-loading">Loading dialogue session...</div>
      </div>
    );
  if (error)
    return (
      <div className="query-shell">
        <div className="alert alert-error" style={{ margin: 40 }}>
          {error}
        </div>
      </div>
    );
  if (!module) return null;

  return (
    <div className="query-shell">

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
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span className="query-mode-badge">💬 Query Mode</span>
          <span
            className="module-difficulty"
            style={{ color: DIFF_COLOR[module.difficulty] }}
          >
            {module.difficulty}
          </span>
        </div>
      </header>

      <div className="query-body">
        {stage === "dialogue" && (
          <div className="dialogue-stage">
            <div className="dialogue-header">
              <p className="detail-label">// QUERY-BASED LEARNING</p>
              <h1 className="learn-title">{module.moduleTitle}</h1>
              <div className="learn-concepts">
                {module.concepts.map((c) => (
                  <span key={c} className="concept-tag">
                    {c}
                  </span>
                ))}
              </div>
              <div className="dialogue-bkt-bar">
                <span className="bkt-label">Your understanding</span>
                <div className="bkt-track">
                  <div
                    className="bkt-fill"
                    style={{ width: `${Math.round(currentPL * 100)}%` }}
                  />
                </div>
                <span className="bkt-pct">{Math.round(currentPL * 100)}%</span>
              </div>
            </div>

            <div className="chat-window">
              {messages.map((msg, i) => (
                <div
                  key={i}
                  className={`chat-bubble ${msg.role === "user" ? "bubble-user" : "bubble-system"}`}
                >
                  <div className="bubble-avatar">
                    {msg.role === "user" ? "👤" : "🤖"}
                  </div>
                  <div className="bubble-content">
                    <p className="bubble-text">{msg.content}</p>
                    {msg.meta?.showsUnderstanding && (
                      <span className="bubble-understood">
                        ✓ understanding detected
                      </span>
                    )}
                  </div>
                </div>
              ))}

              {sending && (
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
              <div ref={bottomRef} />
            </div>

            <div className="chat-input-wrap">
              <textarea
                ref={inputRef}
                className="chat-input"
                value={userInput}
                onChange={(e) => setUserInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask a question or share your understanding... (Enter to send)"
                rows={2}
                disabled={sending}
              />
              <button
                className="chat-send-btn"
                onClick={handleSend}
                disabled={!userInput.trim() || sending}
              >
                {sending ? "⟳" : "↑"}
              </button>
            </div>

            <div className="dialogue-actions">
              {readyForQuiz ? (
                <button
                  className="btn-primary"
                  disabled={loadingQuiz}
                  onClick={handleStartQuiz}
                >
                  {loadingQuiz
                    ? "⟳ Generating quiz..."
                    : "Take Checkpoint Quiz →"}
                </button>
              ) : (
                <button
                  className="btn-secondary"
                  disabled={exchangeCount < 3 || loadingQuiz}
                  onClick={handleStartQuiz}
                  title={
                    exchangeCount < 3 ? "Have at least 3 exchanges first" : ""
                  }
                >
                  {loadingQuiz
                    ? "⟳ Generating..."
                    : `Skip to Quiz ${exchangeCount < 3 ? `(${3 - exchangeCount} more exchanges)` : "→"}`}
                </button>
              )}
            </div>
          </div>
        )}

        {stage === "quiz" && (
          <div className="learn-quiz">
            <p className="detail-label">// CHECKPOINT QUIZ</p>
            <h2 className="learn-title" style={{ fontSize: "1.4rem" }}>
              {module.moduleTitle}
            </h2>
            <p className="quiz-meta">
              {quizQuestions.length} questions · Pass score: 60%
            </p>

            {quizQuestions.map((q, i) => (
              <div key={i} className="quiz-q-card">
                <p className="question-num">
                  Q{i + 1}{" "}
                  <span className="concept-tag-sm">{q.conceptTag}</span>
                  {quizSubmitted && (
                    <span
                      className={`q-result-badge ${quizReview[i]?.correct ? "q-correct" : "q-wrong"}`}
                    >
                      {quizReview[i]?.correct ? "✓ Correct" : "✗ Wrong"}
                    </span>
                  )}
                </p>
                <p className="question-text">{q.question}</p>
                <div className="options-list">
                  {q.options.map((opt, j) => {
                    const selected = quizAnswers[i] === opt;
                    const isCorrect = opt === q.correctAnswer;
                    let cls = "option-item";
                    if (selected && !quizSubmitted) cls += " selected";
                    if (quizSubmitted && isCorrect) cls += " correct";
                    if (quizSubmitted && selected && !isCorrect)
                      cls += " wrong";
                    return (
                      <div
                        key={j}
                        className={cls}
                        onClick={() =>
                          !quizSubmitted &&
                          setQuizAnswers((a) => ({ ...a, [i]: opt }))
                        }
                      >
                        <span className="opt-letter">
                          {String.fromCharCode(65 + j)}
                        </span>
                        {opt}
                        {quizSubmitted && isCorrect && (
                          <span className="opt-check">✓</span>
                        )}
                        {quizSubmitted && selected && !isCorrect && (
                          <span className="opt-x">✗</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}

            {!quizSubmitted && (
              <div className="learn-nav">
                <button
                  className="btn-primary"
                  disabled={!allAnswered}
                  onClick={handleSubmitQuiz}
                >
                  {allAnswered
                    ? "Submit Quiz →"
                    : `Answer all ${quizQuestions.length} questions`}
                </button>
              </div>
            )}

            {quizSubmitted && !quizResult?.passed && (
              <div className="quiz-fail-panel">
                <div className="quiz-fail-header">
                  <span className="fail-icon">💬</span>
                  <div>
                    <p className="fail-title">
                      Score: {quizResult?.score}% — Need 60% to pass
                    </p>
                    <p className="fail-sub">
                      {quizResult?.correct}/{quizResult?.total} correct
                    </p>
                  </div>
                </div>
                <div className="learn-nav" style={{ marginTop: 16, gap: 12 }}>
                  <button
                    className="btn-primary"
                    onClick={() => {
                      setStage("dialogue");
                      setQuizSubmitted(false);
                      setQuizAnswers({});
                      setQuizResult(null);
                      setQuizReview([]);
                      setMessages((prev) => [
                        ...prev,
                        {
                          role: "assistant",
                          content:
                            "Let's keep going — which part felt unclear? Ask me anything and we'll work through it together.",
                          meta: { type: "retry_nudge" },
                        },
                      ]);
                    }}
                  >
                    Continue Dialogue →
                  </button>
                  <button
                    className="btn-secondary"
                    onClick={() => navigate("/dashboard")}
                  >
                    Back to Dashboard
                  </button>
                </div>
              </div>
            )}

            {quizSubmitted && quizResult?.passed && quizResult?.hasCode && (
              <div className="learn-nav" style={{ marginTop: 24 }}>
                <button
                  className="btn-primary"
                  onClick={() => setStage("code")}
                >
                  Try the Code →
                </button>
              </div>
            )}

            {quizSubmitted && quizResult?.passed && !quizResult?.hasCode && (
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
                            }
                          });
                          const { data } = await progressApi.submitCode(
                            id,
                            allResults,
                          );
                          if (data.success && data.data.remedialModuleId) {
                            navigate(`/remedial/${data.data.remedialModuleId}`);
                            return;
                          }
                        } catch (err) {
                          console.warn(err.message);
                        }
                        setCodeRemediating(false);
                      }}
                    >
                      {codeRemediating
                        ? "⟳ Finding help..."
                        : "🆘 I need help →"}
                    </button>
                  )}
                </div>
              </div>
            );
          })()}

        {stage === "result" && (
          <div className="learn-result">
            <span className="result-badge">🎉</span>
            <h2 className="result-title">Module Complete!</h2>
            {quizResult?.total > 0 && (
              <p className="result-score">
                Checkpoint score: <strong>{quizResult.score}%</strong> (
                {quizResult.correct}/{quizResult.total})
              </p>
            )}
            <p className="result-sub">
              You learned this through dialogue — that takes more effort and
              sticks longer.
            </p>
            <div className="dialogue-stat-row">
              <div className="dialogue-stat">
                <span className="ds-num">{exchangeCount}</span>
                <span className="ds-label">exchanges</span>
              </div>
              <div className="dialogue-stat">
                <span className="ds-num">{Math.round(currentPL * 100)}%</span>
                <span className="ds-label">final p(L)</span>
              </div>
              <div className="dialogue-stat">
                <span className="ds-num">
                  {messages.filter((m) => m.meta?.showsUnderstanding).length}
                </span>
                <span className="ds-label">insights shown</span>
              </div>
            </div>
            <div className="result-actions">
              <button
                className="btn-primary"
                onClick={() => navigate("/dashboard")}
              >
                Next Module →
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
