import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { projectApi } from "../api/projects";
import { progressApi } from "../api/progress";
import "./Learn.css";
import "./Project.css";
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

export default function ProjectPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [project, setProject] = useState(null);
  const [steps, setSteps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");

  const [currentStep, setCurrentStep] = useState(1);
  const [stepsCompleted, setStepsCompleted] = useState([]);
  const [stage, setStage] = useState("intro"); // intro | steps | final | result

  const [codeMap, setCodeMap] = useState({});
  const [runResults, setRunResults] = useState({});
  const [running, setRunning] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [stepJustPassed, setStepJustPassed] = useState(false);

  const [finalCode, setFinalCode] = useState("");
  const [finalResults, setFinalResults] = useState(null);
  const [finalRunning, setFinalRunning] = useState(false);
  const [finalSubmitting, setFinalSubmitting] = useState(false);
  const [finalEval, setFinalEval] = useState(null);

  const [helperOpen, setHelperOpen] = useState(false);
  const [helperMessages, setHelperMessages] = useState([]);
  const [helperInput, setHelperInput] = useState("");
  const [helperSending, setHelperSending] = useState(false);
  const helperBottomRef = useRef(null);

  const [requestingRemedial, setRequestingRemedial] = useState(false);
  const [remedialMessage, setRemedialMessage] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const { data } = await projectApi.get(id);
        if (!data.success) {
          setError("Could not load project.");
          return;
        }

        setProject(data.data.project);
        const sp = data.data.studentProgress;

        if (!sp?.started || !sp?.steps?.length) return; 

        setSteps(sp.steps);
        setStepsCompleted(sp.stepsCompleted || []);

        const cm = {};
        sp.steps.forEach((s) => {
          const attempt = sp.stepAttempts?.find(
            (a) => a.stepNumber === s.stepNumber,
          );
          cm[s.stepNumber] = attempt?.submittedCode || s.starterCode;
        });
        setCodeMap(cm);

        if (sp.finalCodeSoFar) setFinalCode(sp.finalCodeSoFar);

        const totalSteps = sp.steps.length;
        const nonOptional = sp.steps
          .filter((s) => !s.isOptional)
          .map((s) => s.stepNumber);
        const allDone = nonOptional.every((n) =>
          (sp.stepsCompleted || []).includes(n),
        );

        if (sp.completed) {
          const last = sp.finalAttempts?.[sp.finalAttempts.length - 1];
          if (last)
            setFinalEval({
              passed: last.passed,
              overallScore: last.overallScore,
              correctnessScore: last.correctnessScore,
              conceptUsageScore: last.conceptUsageScore,
              codeQualityScore: last.codeQualityScore,
              testsPassed: last.testsPassed,
              testsTotal: last.testsTotal,
              threshold: 65,
              feedback: last.feedback || {},
            });
          setStage("result");
        } else if (allDone || sp.currentStep > totalSteps) {
          setStage("final");
        } else {
          const safe = Math.min(Math.max(sp.currentStep || 1, 1), totalSteps);
          setCurrentStep(safe);
          setStage("steps");
        }
      } catch {
        setError("Could not load project.");
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  useEffect(() => {
    helperBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [helperMessages]);

  const handleRequestRemedial = async (concept) => {
    if (requestingRemedial) return;
    setRequestingRemedial(true);
    setRemedialMessage("");
    try {
      const { data } = await progressApi.submitCode(id, [
        {
          conceptTag: concept,
          passed: false,
          input: "",
          expected: "",
          actual: "Student stuck on project step",
          userCode: codeMap[currentStep] || "",
        },
      ]);
      if (data.success && data.data.remedialModuleId) {
        setRemedialMessage("📚 Remedial module added to your learning path!");
      } else if (data.data?.codeDecision === "skip") {
        setRemedialMessage(
          "💡 Your BKT shows strong knowledge here — try the hint or AI helper first.",
        );
      } else {
        setRemedialMessage("✓ Support added to your learning path.");
      }
    } catch {
      setRemedialMessage("Could not request remedial. Try again.");
    } finally {
      setRequestingRemedial(false);
    }
  };

  const handleStart = async () => {
    setStarting(true);
    try {
      const { data } = await projectApi.start(id);
      if (data.success) {
        const s = data.data.steps;
        setSteps(s);
        setCurrentStep(1);
        setStepsCompleted([]);
        const cm = {};
        s.forEach((step) => {
          cm[step.stepNumber] = step.starterCode;
        });
        setCodeMap(cm);
        setStage("steps");
      }
    } catch {
      setError("Failed to generate project steps. Try again.");
    } finally {
      setStarting(false);
    }
  };

  const handleRunStep = async (stepNum) => {
    const code = codeMap[stepNum] || "";
    setRunning((r) => ({ ...r, [stepNum]: true }));
    setRunResults((r) => ({ ...r, [stepNum]: null }));
    try {
      const { data } = await projectApi.runStep(id, stepNum, code);
      if (data.success) setRunResults((r) => ({ ...r, [stepNum]: data.data }));
    } catch {
      setRunResults((r) => ({
        ...r,
        [stepNum]: { error: "Sandbox unreachable." },
      }));
    } finally {
      setRunning((r) => ({ ...r, [stepNum]: false }));
    }
  };

  const handleSubmitStep = async (stepNum) => {
    const code = codeMap[stepNum] || "";
    setSubmitting(true);
    try {
      const { data } = await projectApi.submitStep(id, stepNum, code);
      if (data.success) {
        setRunResults((r) => ({ ...r, [stepNum]: data.data }));

        if (data.data.passed) {
          setStepsCompleted(data.data.stepsCompleted || []);
          setStepJustPassed(true);
          setTimeout(() => setStepJustPassed(false), 2000);

          if (data.data.allStepsDone) {
            setFinalCode(code);
            setTimeout(() => setStage("final"), 1200);
          } else {
            const nextNum = data.data.nextStep;
            const safeNext = Math.min(Math.max(nextNum, 1), steps.length);
            setTimeout(() => {
              setCurrentStep(safeNext);
              const nextStep = steps.find((s) => s.stepNumber === safeNext);
              if (nextStep) {
                setCodeMap((m) => ({
                  ...m,
                  [safeNext]: m[safeNext] || nextStep.starterCode,
                }));
              }
              window.scrollTo({ top: 0, behavior: "smooth" });
            }, 800);
          }
        }
      }
    } catch {
      setError("Step submission failed. Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleHelperSend = async () => {
    if (!helperInput.trim() || helperSending) return;
    const msg = helperInput.trim();
    setHelperInput("");
    setHelperSending(true);
    setHelperMessages((prev) => [...prev, { role: "user", content: msg }]);
    try {
      const { data } = await projectApi.getStepHint(
        id,
        currentStep,
        msg,
        helperMessages.map((m) => ({ role: m.role, content: m.content })),
      );
      if (data.success) {
        setHelperMessages((prev) => [
          ...prev,
          { role: "assistant", content: data.data.response },
        ]);
      }
    } catch {
      setHelperMessages((prev) => [
        ...prev,
        { role: "assistant", content: "Could not get hint. Try again." },
      ]);
    } finally {
      setHelperSending(false);
    }
  };

  const handleFinalRun = async () => {
    setFinalRunning(true);
    setFinalResults(null);
    try {
      const { data } = await projectApi.runFinal(id, finalCode);
      if (data.success) setFinalResults(data.data);
    } catch {
      setError("Sandbox unreachable.");
    } finally {
      setFinalRunning(false);
    }
  };

  const handleFinalSubmit = async () => {
    setFinalSubmitting(true);
    try {
      const { data } = await projectApi.submitFinal(id, finalCode);
      if (data.success) {
        setFinalEval(data.data);
        setFinalResults({
          results: data.data.testResults,
          allPassed: data.data.testsPassed === data.data.testsTotal,
        });
        setStage("result");
      }
    } catch {
      setError("Final submission failed. Try again.");
    } finally {
      setFinalSubmitting(false);
    }
  };

  const scoreColor = (s) =>
    s >= 80 ? "#39d98a" : s >= 60 ? "#ffb547" : "#ff5c5c";

  const safeCurrentStep = Math.min(Math.max(currentStep, 1), steps.length || 1);
  const activeStep =
    steps.find((s) => s.stepNumber === safeCurrentStep) || steps[0] || null;

  if (loading)
    return (
      <div className="project-shell">
        <div className="learn-loading">Loading project...</div>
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
  if (!project) return null;

  return (
    <div className="project-shell">
      <header className="learn-header">
        <button className="back-btn" onClick={() => navigate("/projects")}>
          ← Projects
        </button>
        <div className="learn-progress-bar">
          {stage === "steps" &&
            steps.length > 0 &&
            steps.map((s) => (
              <span
                key={s.stepNumber}
                style={{ display: "flex", alignItems: "center", gap: 4 }}
              >
                <span
                  className="step-pip"
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: "50%",
                    display: "inline-block",
                    background: stepsCompleted.includes(s.stepNumber)
                      ? "#39d98a"
                      : s.stepNumber === safeCurrentStep
                        ? "var(--accent)"
                        : "var(--border)",
                  }}
                  title={`Step ${s.stepNumber}: ${s.title}`}
                />
              </span>
            ))}
          {stage === "final" && (
            <span
              style={{
                color: "var(--accent)",
                fontSize: "0.78rem",
                fontFamily: "var(--font-display)",
                fontWeight: 700,
              }}
            >
              🏁 Final Project
            </span>
          )}
          {stage === "result" && (
            <span
              style={{
                color: "#39d98a",
                fontSize: "0.78rem",
                fontFamily: "var(--font-display)",
                fontWeight: 700,
              }}
            >
              ✓ Complete
            </span>
          )}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span className="query-mode-badge">🏗️ Project</span>
          <span
            className="module-difficulty"
            style={{ color: DIFF_COLOR[project.difficulty] }}
          >
            {project.difficulty}
          </span>
        </div>
      </header>

      <div className="project-body">
        {stage === "intro" && (
          <div className="project-intro">
            <p className="detail-label">// FULL PYTHON CAPSTONE</p>
            <h1 className="learn-title">{project.title}</h1>
            <div className="learn-concepts" style={{ marginBottom: 24 }}>
              {project.clusterConcepts?.slice(0, 6).map((c) => (
                <span key={c} className="concept-tag">
                  {c.replace(/_/g, " ")}
                </span>
              ))}
              {project.clusterConcepts?.length > 6 && (
                <span className="concept-tag">
                  +{project.clusterConcepts.length - 6} more
                </span>
              )}
            </div>
            <div className="project-intro-desc">
              <p className="detail-label" style={{ marginBottom: 8 }}>
                // WHAT YOU WILL BUILD
              </p>
              <pre className="project-desc-text">{project.description}</pre>
            </div>
            {project.requirements?.length > 0 && (
              <div className="project-requirements" style={{ marginTop: 24 }}>
                <p className="detail-label" style={{ marginBottom: 10 }}>
                  // WHAT YOU WILL LEARN
                </p>
                {project.requirements.map((r, i) => (
                  <div key={i} className="req-item">
                    <span className="req-dot">◆</span>
                    <div>
                      <span className="req-text">{r.description}</span>
                      <span
                        className="concept-tag-sm"
                        style={{ marginLeft: 8 }}
                      >
                        {r.conceptTag.replace(/_/g, " ")}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div className="project-intro-how" style={{ marginTop: 24 }}>
              <p className="detail-label" style={{ marginBottom: 8 }}>
                // HOW IT WORKS
              </p>
              <div className="how-steps">
                {[
                  {
                    icon: "🧠",
                    text: "AI reads your BKT knowledge state and generates ~30 personalised steps",
                  },
                  {
                    icon: "📝",
                    text: "Each step teaches one concept and adds it to the same growing codebase",
                  },
                  {
                    icon: "🆘",
                    text: "Stuck? Hit AI Helper for Socratic guidance, or Request Remedial for a focused review",
                  },
                  {
                    icon: "🏁",
                    text: "Complete all steps to unlock the final project submission and AI evaluation",
                  },
                ].map((h, i) => (
                  <div key={i} className="how-step-item">
                    <span className="how-icon">{h.icon}</span>
                    <span className="how-text">{h.text}</span>
                  </div>
                ))}
              </div>
            </div>
            <button
              className="btn-primary"
              style={{ marginTop: 32, width: "100%", padding: "14px" }}
              disabled={starting}
              onClick={handleStart}
            >
              {starting
                ? "⟳ Generating your personalised steps..."
                : "Start Capstone Project →"}
            </button>
          </div>
        )}

        {stage === "steps" &&
          (activeStep ? (
            <div className="guided-steps-layout">
              <div className="steps-sidebar">
                <p className="detail-label">// STEPS</p>
                {(() => {
                  let lastPhase = null;
                  return steps.map((s) => {
                    const done = stepsCompleted.includes(s.stepNumber);
                    const current = s.stepNumber === safeCurrentStep;
                    const locked = !done && s.stepNumber > safeCurrentStep;
                    const showPhaseHeader = s.phase && s.phase !== lastPhase;
                    lastPhase = s.phase || lastPhase;
                    return (
                      <div key={s.stepNumber}>
                        {showPhaseHeader && (
                          <p className="sidebar-phase-label">{s.phase}</p>
                        )}
                        <div
                          className={`step-list-item ${done ? "step-done" : current ? "step-current" : locked ? "step-locked" : ""}`}
                          onClick={() =>
                            !locked && setCurrentStep(s.stepNumber)
                          }
                        >
                          <div className="step-list-num">
                            {done ? "✓" : s.stepNumber}
                          </div>
                          <div className="step-list-info">
                            <span className="step-list-title">{s.title}</span>
                            <span className="step-list-concept">
                              {s.concept?.replace(/_/g, " ")}
                            </span>
                          </div>
                          {s.isOptional && (
                            <span className="step-optional-tag">optional</span>
                          )}
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>

              <div className="step-content">
                <div className="step-header">
                  <div>
                    <p className="detail-label">
                      // STEP {activeStep.stepNumber} OF {steps.length}
                      {activeStep.phase && (
                        <span
                          style={{ color: "var(--text-muted)", marginLeft: 12 }}
                        >
                          · {activeStep.phase}
                        </span>
                      )}
                    </p>
                    <h2 className="learn-title" style={{ fontSize: "1.5rem" }}>
                      {activeStep.title}
                    </h2>
                    <span className="concept-tag-sm">
                      {activeStep.concept?.replace(/_/g, " ")}
                    </span>
                  </div>
                  <button
                    className="btn-help"
                    onClick={() => {
                      setHelperOpen(true);
                      if (helperMessages.length === 0) {
                        setHelperMessages([
                          { role: "assistant", content: activeStep.hint },
                        ]);
                      }
                    }}
                  >
                    🆘 Get Help
                  </button>
                </div>

                <div className="step-explanation">
                  <p className="detail-label" style={{ marginBottom: 8 }}>
                    // CONCEPT EXPLAINED
                  </p>
                  <p className="step-explanation-text">
                    {activeStep.explanation}
                  </p>
                </div>

                <div className="step-task">
                  <p className="detail-label" style={{ marginBottom: 8 }}>
                    // YOUR TASK
                  </p>
                  <p className="step-task-text">{activeStep.task}</p>
                </div>

                <div className="editor-wrap">
                  <div className="editor-toolbar">
                    <span className="editor-lang">python</span>
                    <span
                      style={{
                        fontSize: "0.62rem",
                        color: "var(--text-muted)",
                        fontFamily: "var(--font-mono)",
                      }}
                    >
                      Tab = 4 spaces
                    </span>
                    <button
                      className="btn-reset-code"
                      onClick={() =>
                        setCodeMap((m) => ({
                          ...m,
                          [activeStep.stepNumber]: activeStep.starterCode,
                        }))
                      }
                    >
                      ↺ Reset
                    </button>
                  </div>
                  <textarea
                    className="code-editor"
                    value={
                      codeMap[activeStep.stepNumber] || activeStep.starterCode
                    }
                    onChange={(e) =>
                      setCodeMap((m) => ({
                        ...m,
                        [activeStep.stepNumber]: e.target.value,
                      }))
                    }
                    onKeyDown={(e) =>
                      handleTabKey(
                        e,
                        codeMap[activeStep.stepNumber] ||
                          activeStep.starterCode,
                        (v) =>
                          setCodeMap((m) => ({
                            ...m,
                            [activeStep.stepNumber]: v,
                          })),
                      )
                    }
                    spellCheck={false}
                    rows={Math.max(
                      10,
                      (
                        codeMap[activeStep.stepNumber] ||
                        activeStep.starterCode ||
                        ""
                      ).split("\n").length + 2,
                    )}
                  />
                </div>

                {runResults[activeStep.stepNumber] &&
                  !runResults[activeStep.stepNumber].error && (
                    <div className="code-results">
                      <p className="results-label">
                        {runResults[activeStep.stepNumber].allPassed
                          ? "✓ All tests passed!"
                          : `${runResults[activeStep.stepNumber].testsPassed}/${runResults[activeStep.stepNumber].testsTotal} tests passed`}
                      </p>
                      {runResults[activeStep.stepNumber].results?.map(
                        (tc, j) => (
                          <div
                            key={j}
                            className={`test-result ${tc.passed ? "pass" : "fail"}`}
                          >
                            <span className="tc-status">
                              {tc.passed ? "✓" : "✗"}
                            </span>
                            <div className="tc-detail">
                              {tc.description && (
                                <span className="tc-desc">
                                  {tc.description}
                                </span>
                              )}
                              <span className="tc-input">
                                Input: <code>{tc.input}</code>
                              </span>
                              <span className="tc-expected">
                                Expected: <code>{tc.expectedOutput}</code>
                              </span>
                              {!tc.passed && (
                                <span className="tc-got">
                                  Got: <code>{tc.actualOutput || "Error"}</code>
                                </span>
                              )}
                            </div>
                          </div>
                        ),
                      )}
                    </div>
                  )}
                {runResults[activeStep.stepNumber]?.error && (
                  <div className="alert alert-error" style={{ marginTop: 12 }}>
                    {runResults[activeStep.stepNumber].error}
                  </div>
                )}

                {stepJustPassed && (
                  <div
                    className="step-passed-banner"
                    style={{
                      background: "rgba(57,217,138,0.2)",
                      fontSize: "1rem",
                      padding: "14px",
                    }}
                  >
                    🎉 Step {activeStep.stepNumber} complete! Moving to next
                    step...
                  </div>
                )}
                {!stepJustPassed &&
                  stepsCompleted.includes(activeStep.stepNumber) && (
                    <div className="step-passed-banner">
                      ✓ Step {activeStep.stepNumber} completed — you can edit
                      and resubmit.
                    </div>
                  )}

                <div className="step-actions">
                  <button
                    className="btn-run"
                    disabled={running[activeStep.stepNumber]}
                    onClick={() => handleRunStep(activeStep.stepNumber)}
                  >
                    {running[activeStep.stepNumber]
                      ? "⟳ Running..."
                      : "▶ Run Code"}
                  </button>
                  {!stepsCompleted.includes(activeStep.stepNumber) && (
                    <button
                      className="btn-primary"
                      disabled={submitting}
                      onClick={() => handleSubmitStep(activeStep.stepNumber)}
                    >
                      {submitting ? "⟳ Checking..." : "Submit Step →"}
                    </button>
                  )}
                  {stepsCompleted.includes(activeStep.stepNumber) &&
                    safeCurrentStep > activeStep.stepNumber && (
                      <button
                        className="btn-primary"
                        onClick={() => setCurrentStep(safeCurrentStep)}
                      >
                        Go to Current Step →
                      </button>
                    )}
                </div>
                <div className="step-help-row">
                  <button
                    className="btn-help"
                    onClick={() => {
                      setHelperOpen(true);
                      if (helperMessages.length === 0) {
                        setHelperMessages([
                          { role: "assistant", content: activeStep.hint },
                        ]);
                      }
                    }}
                  >
                    💬 AI Helper
                  </button>
                  {!stepsCompleted.includes(activeStep.stepNumber) && (
                    <button
                      className="btn-remedial-req"
                      disabled={requestingRemedial}
                      onClick={() => handleRequestRemedial(activeStep.concept)}
                    >
                      {requestingRemedial
                        ? "⟳ Adding..."
                        : "📚 Request Remedial"}
                    </button>
                  )}
                </div>

                {remedialMessage && (
                  <div className="remedial-notice" style={{ marginTop: 8 }}>
                    <span className="remedial-icon">📚</span>
                    <p className="remedial-text">{remedialMessage}</p>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div
              style={{
                textAlign: "center",
                padding: "80px 24px",
                color: "var(--text-muted)",
              }}
            >
              <p style={{ fontSize: "2rem", marginBottom: 16 }}>⟳</p>
              <p>Loading step...</p>
            </div>
          ))}

        {stage === "final" && (
          <div className="final-stage">
            <p className="detail-label">// FINAL PROJECT</p>
            <h2 className="learn-title" style={{ fontSize: "1.6rem" }}>
              🏁 {project.title} — Final Submission
            </h2>
            <p className="step-explanation-text" style={{ marginBottom: 24 }}>
              You've completed all the steps. Now write the complete working
              version using everything you've learned across all {steps.length}{" "}
              steps.
            </p>
            <div className="editor-wrap">
              <div className="editor-toolbar">
                <span className="editor-lang">python</span>
                <button
                  className="btn-reset-code"
                  onClick={() => setFinalCode(project.finalStarterCode || "")}
                >
                  ↺ Reset
                </button>
              </div>
              <textarea
                className="code-editor"
                value={finalCode}
                onChange={(e) => setFinalCode(e.target.value)}
                onKeyDown={(e) => handleTabKey(e, finalCode, setFinalCode)}
                spellCheck={false}
                rows={Math.max(16, finalCode.split("\n").length + 2)}
              />
            </div>
            {finalResults && (
              <div className="code-results" style={{ marginTop: 12 }}>
                <p className="results-label">
                  {finalResults.allPassed
                    ? `✓ All tests passed!`
                    : `${finalResults.results?.filter((r) => r.passed).length}/${finalResults.results?.length} tests passed`}
                </p>
                {finalResults.results?.map((tc, j) => (
                  <div
                    key={j}
                    className={`test-result ${tc.passed ? "pass" : "fail"}`}
                  >
                    <span className="tc-status">{tc.passed ? "✓" : "✗"}</span>
                    <div className="tc-detail">
                      {tc.description && (
                        <span className="tc-desc">{tc.description}</span>
                      )}
                      <span className="tc-input">
                        Input: <code>{tc.input}</code>
                      </span>
                      <span className="tc-expected">
                        Expected: <code>{tc.expectedOutput}</code>
                      </span>
                      {!tc.passed && (
                        <span className="tc-got">
                          Got: <code>{tc.actualOutput || "Error"}</code>
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div className="step-actions" style={{ marginTop: 16 }}>
              <button
                className="btn-run"
                disabled={finalRunning}
                onClick={handleFinalRun}
              >
                {finalRunning ? "⟳ Running..." : "▶ Run Tests"}
              </button>
              <button
                className="btn-primary"
                disabled={finalSubmitting}
                onClick={handleFinalSubmit}
              >
                {finalSubmitting
                  ? "⟳ Evaluating..."
                  : "🚀 Submit for AI Evaluation"}
              </button>
            </div>
            <p className="submit-note">
              AI evaluates correctness, concept usage, and code quality. Pass
              threshold adapts to your BKT state.
            </p>
          </div>
        )}

        {stage === "result" &&
          (!finalEval ? (
            <div
              className="learn-result"
              style={{ textAlign: "center", padding: "60px 24px" }}
            >
              <span className="result-badge">🏆</span>
              <h2 className="result-title">Project Completed!</h2>
              <p className="result-sub">
                You have already completed this capstone project.
              </p>
              <div className="result-actions" style={{ marginTop: 24 }}>
                <button
                  className="btn-primary"
                  onClick={() => navigate("/projects")}
                >
                  Back to Projects →
                </button>
              </div>
            </div>
          ) : (
            <div className="project-result">
              <div className="result-verdict">
                <span className="result-badge">
                  {finalEval.passed ? "🏆" : "📝"}
                </span>
                <h2 className="result-title">
                  {finalEval.passed
                    ? "Project Complete!"
                    : "Good Effort — Keep Going"}
                </h2>
                <p className="result-sub">
                  {finalEval.passed
                    ? `You cleared the BKT-adjusted threshold of ${finalEval.threshold}%.`
                    : `Score: ${finalEval.overallScore}% — threshold was ${finalEval.threshold}%.`}
                </p>
              </div>
              <div className="score-breakdown">
                <p className="detail-label">// SCORE BREAKDOWN</p>
                <div className="score-axes">
                  {[
                    {
                      label: "Correctness",
                      score: finalEval.correctnessScore,
                      note: `${finalEval.testsPassed}/${finalEval.testsTotal} tests`,
                      weight: "40%",
                    },
                    {
                      label: "Concept Usage",
                      score: finalEval.conceptUsageScore,
                      note: "required concepts demonstrated",
                      weight: "35%",
                    },
                    {
                      label: "Code Quality",
                      score: finalEval.codeQualityScore,
                      note: "structure, naming, clarity",
                      weight: "25%",
                    },
                  ].map((axis) => {
                    const c =
                      axis.score >= 80
                        ? "#39d98a"
                        : axis.score >= 60
                          ? "#ffb547"
                          : "#ff5c5c";
                    return (
                      <div key={axis.label} className="score-axis">
                        <div className="score-axis-header">
                          <span className="score-axis-label">{axis.label}</span>
                          <span className="score-axis-weight">
                            {axis.weight}
                          </span>
                          <span className="score-axis-num" style={{ color: c }}>
                            {axis.score}%
                          </span>
                        </div>
                        <div className="score-bar-track">
                          <div
                            className="score-bar-fill"
                            style={{ width: `${axis.score}%`, background: c }}
                          />
                        </div>
                        <span className="score-axis-note">{axis.note}</span>
                      </div>
                    );
                  })}
                  <div className="score-overall">
                    <span>Overall Score</span>
                    <span
                      style={{
                        color: scoreColor(finalEval.overallScore),
                        fontWeight: 800,
                        fontSize: "1.4rem",
                      }}
                    >
                      {finalEval.overallScore}%
                    </span>
                  </div>
                </div>
              </div>
              {finalEval.feedback && (
                <div className="project-feedback">
                  <p className="detail-label">// AI FEEDBACK</p>
                  {finalEval.feedback.summary && (
                    <p className="feedback-summary">
                      {finalEval.feedback.summary}
                    </p>
                  )}
                  {finalEval.feedback.conceptsUsed?.length > 0 && (
                    <div className="feedback-section">
                      <p className="feedback-section-title">
                        ✓ Concepts demonstrated
                      </p>
                      <div className="feedback-tags">
                        {finalEval.feedback.conceptsUsed.map((c) => (
                          <span
                            key={c}
                            className="concept-tag feedback-tag-good"
                          >
                            {c.replace(/_/g, " ")}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  {finalEval.feedback.suggestions?.length > 0 && (
                    <div className="feedback-section">
                      <p className="feedback-section-title">💡 Suggestions</p>
                      <ul className="feedback-list">
                        {finalEval.feedback.suggestions.map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {finalEval.feedback.bktDecision && (
                    <div className="bkt-decision-note">
                      <span className="bkt-decision-icon">🧠</span>
                      <p className="bkt-decision-text">
                        {finalEval.feedback.bktDecision}
                      </p>
                    </div>
                  )}
                </div>
              )}
              <div className="result-actions" style={{ marginTop: 32 }}>
                {!finalEval.passed && (
                  <button
                    className="btn-primary"
                    onClick={() => setStage("final")}
                  >
                    Improve & Resubmit →
                  </button>
                )}
                <button
                  className={finalEval.passed ? "btn-primary" : "btn-secondary"}
                  onClick={() => navigate("/projects")}
                >
                  {finalEval.passed ? "Back to Projects →" : "Back to Projects"}
                </button>
              </div>
            </div>
          ))}

        {helperOpen && activeStep && (
          <div
            className="dialogue-panel-overlay"
            onClick={(e) => {
              if (e.target === e.currentTarget) setHelperOpen(false);
            }}
          >
            <div className="dialogue-panel">
              <div className="dialogue-panel-header">
                <span className="dialogue-panel-title">
                  🆘 Step {activeStep.stepNumber} Helper — {activeStep.title}
                </span>
                <button
                  className="dialogue-panel-close"
                  onClick={() => setHelperOpen(false)}
                >
                  ✕
                </button>
              </div>
              <div className="dialogue-panel-chat">
                {helperMessages.map((msg, i) => (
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
                {helperSending && (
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
                <div ref={helperBottomRef} />
              </div>
              <div className="dialogue-panel-input">
                <textarea
                  className="chat-input"
                  value={helperInput}
                  onChange={(e) => setHelperInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleHelperSend();
                    }
                  }}
                  placeholder="Ask for help on this step..."
                  rows={2}
                  disabled={helperSending}
                />
                <button
                  className="chat-send-btn"
                  onClick={handleHelperSend}
                  disabled={!helperInput.trim() || helperSending}
                >
                  {helperSending ? "⟳" : "↑"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
