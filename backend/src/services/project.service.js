/**
 * Project Evaluation Service
 * Three-axis AI evaluation:
 *   Axis 1 — Correctness:    sandbox test results (40% weight)
 *   Axis 2 — Concept usage:  did they use the required concepts? (35% weight)
 *   Axis 3 — Code quality:   naming, structure, clarity (25% weight)
 *
 * BKT decides pass/fail:
 *   - Computes weighted overall score
 *   - Cross-references with student's BKT p(L) per concept
 *   - Higher BKT knowledge → lower pass threshold (they've proven it before)
 *   - Lower BKT knowledge → higher pass threshold (need stronger evidence)
 */

const axios        = require('axios');
const { jsonrepair } = require('jsonrepair');

const CEREBRAS_BASE_URL = process.env.CEREBRAS_BASE_URL || 'https://api.cerebras.ai/v1';
const CEREBRAS_API_KEY  = process.env.CEREBRAS_API_KEY;
const CEREBRAS_MODEL    = process.env.CEREBRAS_MODEL    || 'llama3.1-70b';
const ML_URL            = process.env.ML_SERVICE_URL    || 'http://ml-service:5000';

const client = axios.create({
  baseURL: CEREBRAS_BASE_URL,
  headers: {
    'Authorization': `Bearer ${CEREBRAS_API_KEY}`,
    'Content-Type':  'application/json',
  },
  timeout: 30000,
});

async function complete(systemPrompt, userPrompt, maxTokens = 1500) {
  const res = await client.post('/chat/completions', {
    model:      CEREBRAS_MODEL,
    max_tokens: maxTokens,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user',   content: userPrompt   },
    ],
    temperature: 0.3,  
  });
  return res.data.choices[0].message.content.trim();
}

function parseJSON(raw) {
  const cleaned = raw.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
  return JSON.parse(jsonrepair(cleaned));
}

async function evaluateWithAI({ code, project, testResults }) {
  const requirementsList = project.requirements
    .map(r => `  - ${r.description} (concept: ${r.conceptTag})`)
    .join('\n');

  const testSummary = testResults
    .map(r => `  ${r.passed ? '✓' : '✗'} ${r.description || r.input}: expected "${r.expectedOutput}", got "${r.actualOutput || 'Error'}"`)
    .join('\n');

  const systemPrompt = `You are an expert Python code evaluator for an educational platform.
Evaluate student code across two dimensions: concept usage and code quality.
Always respond with valid JSON only — no explanation, no markdown, no preamble.`;

  const userPrompt = `Project: "${project.title}"
Difficulty: ${project.difficulty}

Student's code:
\`\`\`python
${code}
\`\`\`

Test results from sandbox:
${testSummary}

Required concepts the student must demonstrate:
${requirementsList}

Evaluate the code and return this exact JSON:
{
  "conceptUsageScore": <0-100>,
  "codeQualityScore": <0-100>,
  "conceptsUsed": ["list", "of", "concepts", "actually", "used"],
  "conceptsMissing": ["concepts", "required", "but", "not", "used"],
  "qualityNotes": [
    "specific observation about code quality (positive or negative)"
  ],
  "suggestions": [
    "one concrete actionable improvement suggestion"
  ],
  "summary": "2-3 sentence overall assessment of the student's solution"
}

Scoring guidelines:
conceptUsageScore:
  100 = used all required concepts correctly
  70  = used most required concepts, minor gaps
  40  = used some concepts, significant gaps
  0   = ignored required concepts entirely

codeQualityScore:
  100 = clean, meaningful names, well-structured, no redundancy
  70  = mostly good, minor issues
  40  = works but poorly structured or hard to read
  0   = very messy, confusing variable names, significant redundancy

Be specific — reference actual variable names and patterns in their code.
Limit qualityNotes to 3 items. Limit suggestions to 2 items.`;

  const raw  = await complete(systemPrompt, userPrompt, 1200);
  return parseJSON(raw);
}

async function decidePassed({ userId, project, overallScore, aiEval, testResults }) {
  try {
    const { data } = await axios.get(
      `${ML_URL}/bkt/state/${userId}`,
      { timeout: 5000 }
    );
    const bktState    = data.success ? data.data.knowledgeState : {};
    const concepts    = project.clusterConcepts;

    const avgPL = concepts.length > 0
      ? concepts.reduce((sum, c) => sum + (bktState[c] ?? 0.15), 0) / concepts.length
      : 0.15;

    let threshold;
    let reasoning;

    if (avgPL >= 0.70) {
      threshold = 55;
      reasoning = `BKT shows strong prior knowledge (avg p(L)=${avgPL.toFixed(2)}) — pass threshold lowered to 55%. You've already demonstrated solid understanding of these concepts.`;
    } else if (avgPL >= 0.40) {
      threshold = 65;
      reasoning = `BKT shows moderate knowledge (avg p(L)=${avgPL.toFixed(2)}) — standard threshold of 65% applied.`;
    } else {
      threshold = 75;
      reasoning = `BKT shows low prior knowledge (avg p(L)=${avgPL.toFixed(2)}) — threshold raised to 75%. The project needs to demonstrate stronger understanding to confirm learning.`;
    }

    const passed = overallScore >= threshold;

    console.log(`[PROJECT EVAL] score=${overallScore} avgBKT=${avgPL.toFixed(2)} threshold=${threshold} passed=${passed}`);

    return {
      passed,
      threshold,
      avgBKT:    round4(avgPL),
      bktState,
      reasoning,
    };
  } catch (err) {
    console.warn('[PROJECT] BKT decision failed, using fixed threshold:', err.message);
    const passed = overallScore >= 65;
    return { passed, threshold: 65, avgBKT: 0.15, bktState: {}, reasoning: 'Using default threshold (BKT unavailable).' };
  }
}

async function updateBKTFromProject(userId, project, aiEval, testResults) {
  try {
    const passPct = testResults.filter(r => r.passed).length / Math.max(testResults.length, 1);

    const answers = project.clusterConcepts.map(concept => ({
      concept_id: concept,
      correct:    aiEval.conceptsUsed.includes(concept) && passPct >= 0.6,
      source:     'project',
    }));

    const { data } = await axios.post(`${ML_URL}/bkt/update`, {
      userId:  userId.toString(),
      answers,
    }, { timeout: 8000 });

    return data.success ? data.data : null;
  } catch (err) {
    console.warn('[PROJECT BKT]', err.message);
    return null;
  }
}

async function evaluateProject({ userId, project, code, testResults }) {
  const testsPassed       = testResults.filter(r => r.passed).length;
  const testsTotal        = testResults.length;
  const correctnessScore  = testsTotal > 0
    ? Math.round((testsPassed / testsTotal) * 100)
    : 0;

  const aiEval = await evaluateWithAI({ code, project, testResults });

  const overallScore = Math.round(
    correctnessScore          * 0.40 +
    aiEval.conceptUsageScore  * 0.35 +
    aiEval.codeQualityScore   * 0.25
  );

  const bktDecision = await decidePassed({
    userId, project, overallScore, aiEval, testResults,
  });

  const newBKTState = await updateBKTFromProject(userId, project, aiEval, testResults);

  return {
    testsPassed,
    testsTotal,
    correctnessScore,
    conceptUsageScore: aiEval.conceptUsageScore,
    codeQualityScore:  aiEval.codeQualityScore,
    overallScore,
    passed:    bktDecision.passed,
    threshold: bktDecision.threshold,
    feedback: {
      summary:         aiEval.summary,
      conceptsUsed:    aiEval.conceptsUsed,
      conceptsMissing: aiEval.conceptsMissing,
      qualityNotes:    aiEval.qualityNotes,
      suggestions:     aiEval.suggestions,
      bktDecision:     bktDecision.reasoning,
    },
    bktState:   bktDecision.bktState,
    newBKTState,
  };
}

function round4(n) { return Math.round(n * 10000) / 10000; }

module.exports = { evaluateProject };