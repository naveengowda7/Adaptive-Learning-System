/**
 * Project Steps Generation Service — Capstone Edition
 * Generates 25-30 personalised steps for the single capstone project.
 *
 * Each step:
 *   - Teaches exactly ONE concept in depth
 *   - Adds that concept to the SAME growing Student Record System codebase
 *   - Starter code = complete working code from all previous steps, stub for this step
 *   - BKT-aware: weak concepts get deeper explanations, strong ones get shorter intro
 */

const axios          = require('axios');
const { jsonrepair } = require('jsonrepair');

const CEREBRAS_BASE_URL = process.env.CEREBRAS_BASE_URL || 'https://api.cerebras.ai/v1';
const CEREBRAS_API_KEY  = process.env.CEREBRAS_API_KEY;
const CEREBRAS_MODEL    = process.env.CEREBRAS_MODEL    || 'llama3.1-70b';
const ML_URL            = process.env.ML_SERVICE_URL    || 'http://ml-service:5000';

const client = axios.create({
  baseURL: CEREBRAS_BASE_URL,
  headers: { 'Authorization': `Bearer ${CEREBRAS_API_KEY}`, 'Content-Type': 'application/json' },
  timeout: 60000,
});

async function complete(systemPrompt, userPrompt, maxTokens = 6000) {
  const res = await client.post('/chat/completions', {
    model: CEREBRAS_MODEL, max_tokens: maxTokens,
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

async function getStudentBKT(userId, concepts) {
  try {
    const { data } = await axios.get(`${ML_URL}/bkt/state/${userId}`, { timeout: 5000 });
    const state = data.data?.knowledgeState || {};
    return concepts.reduce((acc, c) => {
      const v = state[c];
      acc[c] = typeof v === 'object' ? (v.p_l ?? 0.15) : (v ?? 0.15);
      return acc;
    }, {});
  } catch {
    return concepts.reduce((acc, c) => { acc[c] = 0.15; return acc; }, {});
  }
}

const CONCEPT_ROADMAP = [
  { concept: 'variables',            phase: 1, builds: 'Store a single student\'s name, age and score as variables' },
  { concept: 'data_types',           phase: 1, builds: 'Understand that name is str, age is int, score is float' },
  { concept: 'type_casting',         phase: 1, builds: 'Convert user input strings to correct types (int/float)' },
  { concept: 'comparison_operators', phase: 2, builds: 'Compare scores: is grade above 50? above 75?' },
  { concept: 'boolean_logic',        phase: 2, builds: 'Combine conditions: pass AND attended, or fail OR absent' },
  { concept: 'conditionals',         phase: 2, builds: 'Assign letter grade (A/B/C/D/F) based on score' },
  { concept: 'range',                phase: 3, builds: 'Print a numbered list of student positions' },
  { concept: 'for_loops',            phase: 3, builds: 'Calculate total score by looping through a grades list' },
  { concept: 'while_loops',          phase: 3, builds: 'Keep asking for valid score input until user enters a number' },
  { concept: 'loop_control',         phase: 3, builds: 'Skip invalid entries (continue) and stop on quit (break)' },
  { concept: 'lists',                phase: 4, builds: 'Store multiple student records in a list' },
  { concept: 'indexing',             phase: 4, builds: 'Access first, last, and specific student records' },
  { concept: 'slicing',              phase: 4, builds: 'Get top 3 students from a sorted list' },
  { concept: 'list_methods',         phase: 4, builds: 'Add, remove, and sort student records' },
  { concept: 'list_comprehension',   phase: 4, builds: 'Get names of all students who passed in one line' },
  { concept: 'key_value',            phase: 5, builds: 'Represent one student as a dictionary with name/age/grades keys' },
  { concept: 'dictionaries',         phase: 5, builds: 'Store all student data in a dictionary for fast lookup by name' },
  { concept: 'dict_methods',         phase: 5, builds: 'Use .get(), .keys(), .values(), .items() on student registry' },
  { concept: 'sets',                 phase: 5, builds: 'Track unique subjects enrolled across all students' },
  { concept: 'functions',            phase: 6, builds: 'Create add_student(), display_all(), find_student() functions' },
  { concept: 'parameters',           phase: 6, builds: 'Pass student name and data as parameters to functions' },
  { concept: 'return_values',        phase: 6, builds: 'Return computed average, grade, and search results' },
  { concept: 'scope',                phase: 6, builds: 'Understand why students list must be passed in or global' },
  { concept: 'default_args',         phase: 6, builds: 'Add default passing_score=50 parameter to grade checker' },
  { concept: 'classes',              phase: 7, builds: 'Create Student class with __init__ storing name, age, grades' },
  { concept: 'objects',              phase: 7, builds: 'Create Student instances and access their attributes' },
  { concept: 'methods',              phase: 7, builds: 'Add get_average(), get_grade(), display() methods to Student' },
  { concept: 'encapsulation',        phase: 7, builds: 'Use private __grades with get/set methods for data protection' },
  { concept: 'inheritance',          phase: 7, builds: 'Create GraduateStudent(Student) that adds thesis attribute' },
  { concept: 'exceptions',           phase: 8, builds: 'Understand what exceptions are by triggering common ones' },
  { concept: 'try_except',           phase: 8, builds: 'Wrap score input and file operations in try/except blocks' },
  { concept: 'raise',                phase: 8, builds: 'Raise ValueError when score is outside 0-100 range' },
  { concept: 'finally',              phase: 8, builds: 'Use finally to always close/confirm file operations' },
  { concept: 'custom_exceptions',    phase: 8, builds: 'Create StudentNotFoundError and DuplicateStudentError classes' },
  { concept: 'file_io',              phase: 9, builds: 'Open, read from and write to a students.txt file' },
  { concept: 'context_managers',     phase: 9, builds: 'Use with open() to safely handle file operations' },
  { concept: 'read_write',           phase: 9, builds: 'Save all students to file and load them back on startup' },
  { concept: 'json',                 phase: 9, builds: 'Store student records as JSON for structured persistence' },
];

const PHASE_NAMES = {
  1: 'Foundation — Data',
  2: 'Logic & Decisions',
  3: 'Iteration & Loops',
  4: 'Lists & Collections',
  5: 'Dictionaries & Sets',
  6: 'Functions',
  7: 'Object-Oriented Programming',
  8: 'Error Handling',
  9: 'File I/O & Persistence',
};

async function generateStepBatch({ concepts, bktState, batchNum, previousStepsSummary }) {
  const conceptDetails = concepts.map(c => {
    const pL       = bktState[c.concept] || 0.15;
    const strength = pL >= 0.6 ? 'strong' : pL >= 0.35 ? 'partial' : 'weak';
    return `  - ${c.concept} [student knowledge: ${strength}, p(L)=${pL.toFixed(2)}] → ${c.builds}`;
  }).join('\n');

  const systemPrompt = `You are an expert Python educator building a guided capstone project called "Student Record System".
You are generating steps ${batchNum * 5 + 1}–${batchNum * 5 + concepts.length} of a ~30-step guided project.
Each step adds ONE new Python concept to the same growing codebase.

ABSOLUTE RULES:
1. Each step teaches exactly ONE concept deeply — not a surface mention
2. explanation: 4-6 sentences minimum. Define the concept, show syntax, give a real example relevant to the project
3. task: Precise instruction — exactly what code to write for THIS step only
4. starterCode: MUST include ALL working code from previous steps + ONLY a stub for this step
5. NEVER put the solution in starterCode — only a placeholder/pass/comment
6. testCases: input must call the function being built, expectedOutput must be exact Python output
7. hint: A Socratic question that guides without giving the answer
Always respond with valid JSON only.`;

  const userPrompt = `Generate ${concepts.length} steps for the Student Record System project.

${previousStepsSummary ? `CODE BUILT SO FAR (include this working code in each step's starterCode):
\`\`\`python
${previousStepsSummary}
\`\`\`` : 'This is the beginning of the project.'}

Steps to generate (each concept builds the feature described):
${conceptDetails}

For each step, generate detailed teaching content. 
For 'weak' concepts (p(L) < 0.35), give extra detailed explanation with multiple examples.
For 'strong' concepts (p(L) >= 0.60), keep explanation concise but still complete.

Return a JSON array:
[
  {
    "stepNumber": <number starting from ${batchNum * 5 + 1}>,
    "title": "Verb + concept name (e.g. 'Declare Student Variables')",
    "concept": "<concept_tag>",
    "phase": "<phase name>",
    "explanation": "4-6 sentences: define the concept clearly, show the Python syntax, give a concrete example using student data, explain WHY this is useful in the project.",
    "task": "Write [specific function/code] that [does what]. Add it to your existing code.",
    "starterCode": "<complete working code from all previous steps>\\n\\n# === STEP ${batchNum * 5 + 1}: <concept> ===\\n# TODO: <specific task>\\npass",
    "testCases": [
      {
        "input": "<valid Python expression, e.g. get_average([80, 90, 70])>",
        "expectedOutput": "<exact string Python would print>",
        "description": "<what this tests>"
      }
    ],
    "hint": "A Socratic question: 'What would happen if you...' or 'Think about what [concept] does when...'",
    "isOptional": false
  }
]`;

  const raw   = await complete(systemPrompt, userPrompt, 5000);
  return parseJSON(raw);
}

async function generateProjectSteps({ project, userId }) {
  const bktState = await getStudentBKT(userId, project.clusterConcepts);

  console.log(`[PROJECT STEPS] Generating steps for user ${userId}`);
  console.log(`[PROJECT STEPS] BKT state:`, Object.entries(bktState)
    .map(([k, v]) => `${k}:${(v*100).toFixed(0)}%`).join(', '));

  const BATCH_SIZE  = 5;
  const allSteps    = [];
  let codeSoFar     = '# Student Record System\n# Built step by step\n\nstudents = []\n';

  for (let i = 0; i < CONCEPT_ROADMAP.length; i += BATCH_SIZE) {
    const batch      = CONCEPT_ROADMAP.slice(i, i + BATCH_SIZE);
    const batchNum   = Math.floor(i / BATCH_SIZE);

    console.log(`[PROJECT STEPS] Generating batch ${batchNum + 1}: ${batch.map(b => b.concept).join(', ')}`);

    try {
      const batchSteps = await generateStepBatch({
        concepts:              batch,
        bktState,
        batchNum,
        previousStepsSummary:  codeSoFar.length > 50 ? codeSoFar : null,
      });

      batchSteps.forEach((s, j) => {
        const roadmapItem = batch[j] || batch[0];
        const stepNum     = i + j + 1;

        allSteps.push({
          stepNumber:  s.stepNumber  || stepNum,
          title:       s.title       || `Step ${stepNum}: ${roadmapItem.concept}`,
          concept:     s.concept     || roadmapItem.concept,
          phase:       s.phase       || PHASE_NAMES[roadmapItem.phase] || `Phase ${roadmapItem.phase}`,
          explanation: s.explanation || `Learn about ${roadmapItem.concept} in Python.`,
          task:        s.task        || `Implement ${roadmapItem.builds}.`,
          starterCode: s.starterCode || `${codeSoFar}\n# TODO: ${roadmapItem.builds}\npass`,
          testCases:   (s.testCases  || []).slice(0, 2),
          hint:        s.hint        || `What does ${roadmapItem.concept} allow you to do that you couldn't before?`,
          isOptional:  s.isOptional  || false,
        });

        codeSoFar = s.starterCode || codeSoFar;
      });

    } catch (err) {
      console.error(`[PROJECT STEPS] Batch ${batchNum + 1} failed:`, err.message);
      batch.forEach((item, j) => {
        const stepNum = i + j + 1;
        allSteps.push({
          stepNumber:  stepNum,
          title:       `Step ${stepNum}: ${item.concept.replace(/_/g, ' ')}`,
          concept:     item.concept,
          phase:       PHASE_NAMES[item.phase] || '',
          explanation: `In this step you will learn about ${item.concept.replace(/_/g, ' ')} and use it to ${item.builds}.`,
          task:        `Implement: ${item.builds}`,
          starterCode: `${codeSoFar}\n# TODO: ${item.builds}\npass`,
          testCases:   [],
          hint:        `What would you need to know about ${item.concept.replace(/_/g, ' ')} to complete this task?`,
          isOptional:  false,
        });
      });
    }
  }

  console.log(`[PROJECT STEPS] Generated ${allSteps.length} total steps`);
  return allSteps;
}

async function updateBKTFromStep(userId, concept, passed) {
  try {
    await axios.post(`${ML_URL}/bkt/update`, {
      userId:  userId.toString(),
      answers: [{ concept_id: concept, correct: passed, source: 'project_step' }],
    }, { timeout: 5000 });
  } catch (err) { console.warn('[PROJECT STEP BKT]', err.message); }
}

module.exports = { generateProjectSteps, updateBKTFromStep, getStudentBKT, CONCEPT_ROADMAP, PHASE_NAMES };