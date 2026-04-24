const axios = require('axios');
const { jsonrepair } = require('jsonrepair');

const CEREBRAS_BASE_URL = process.env.CEREBRAS_BASE_URL || 'https://api.cerebras.ai/v1';
const CEREBRAS_API_KEY = process.env.CEREBRAS_API_KEY;
const CEREBRAS_MODEL = process.env.CEREBRAS_MODEL || 'llama3.1-70b';

const client = axios.create({
  baseURL: CEREBRAS_BASE_URL,
  headers: {
    'Authorization': `Bearer ${CEREBRAS_API_KEY}`,
    'Content-Type': 'application/json',
  },
  timeout: 30000,
});

async function complete(systemPrompt, userPrompt, maxTokens = 1000) {
  const response = await client.post('/chat/completions', {
    model: CEREBRAS_MODEL,
    max_tokens: maxTokens,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    temperature: 0.7,
  });
  return response.data.choices[0].message.content.trim();
}

function parseJSON(raw) {
  const cleaned = raw
    .replace(/```json\n?/g, '')
    .replace(/```\n?/g, '')
    .trim();
  const repaired = jsonrepair(cleaned);
  return JSON.parse(repaired);
}


async function generateQuizQuestions({ concept, difficulty, count = 3, existingQuestions = [], context = '' }) {
  const existingSample = existingQuestions.slice(0, 2).map(q => q.question).join('\n- ');
  const avoidClause = existingSample
    ? `\nAvoid questions similar to these already existing ones:\n- ${existingSample}`
    : '';

  const systemPrompt = `You are an expert Python programming educator.
Generate multiple choice quiz questions for students learning Python.
Always respond with valid JSON only — no explanation, no markdown, no preamble.`;

  const userPrompt = `Generate ${count} multiple-choice quiz questions about the Python concept: "${concept}".
Difficulty level: ${difficulty} (EASY=beginner, MEDIUM=intermediate, HARD=advanced).
${avoidClause}

Return a JSON array exactly matching this schema (no extra fields):
[
  {
    "question": "What does ... do?",
    "options": ["option A", "option B", "option C", "option D"],
    "correctAnswer": "option A",
    "conceptTag": "${concept}",
    "difficulty": "${difficulty}"
  }
]

Rules:
- Exactly 4 options per question
- correctAnswer must exactly match one of the options
- Questions must be clear and unambiguous
- For EASY: basic syntax/definition questions
- For MEDIUM: behavior and application questions  
- For HARD: edge cases, tricky behavior, advanced usage`;

  const raw = await complete(systemPrompt, userPrompt, 1200);
  const data = parseJSON(raw);

  return data.map(q => ({
    question: String(q.question),
    options: q.options.slice(0, 4).map(String),
    correctAnswer: String(q.correctAnswer),
    conceptTag: concept,
    difficulty: difficulty,
  }));
}

async function generateContentBlocks({ concept, difficulty, context = '' }) {
  const systemPrompt = `You are an expert Python programming educator.
Create clear, engaging learning content for Python students.
Always respond with valid JSON only — no explanation, no markdown, no preamble.`;

  const userPrompt = `Create learning content blocks for the Python concept: "${concept}".
Difficulty: ${difficulty}.${context ? '\n\nSpecial instructions: ' + context : ''}

Return a JSON array of content blocks exactly matching this schema:
[
  {
    "type": "explanation",
    "text": "Clear explanation of the concept...",
    "code": null,
    "explanation": null
  },
  {
    "type": "example",
    "text": "Example title",
    "code": "# Python code example\\nprint('hello')",
    "explanation": "What this code demonstrates..."
  }
]

Rules:
- Include 1 explanation block and 1-2 example blocks
- Code must be valid Python
- Use \\n for newlines inside code strings
- Keep explanations concise but complete
- Examples must be runnable`;

  const raw = await complete(systemPrompt, userPrompt, 1500);
  return parseJSON(raw);
}

async function generateCodingProblem({ concept, difficulty }) {
  const systemPrompt = `You are an expert Python programming educator.
Create coding exercises for Python students.
Always respond with valid JSON only — no explanation, no markdown, no preamble.`;

  const userPrompt = `Create a coding problem for the Python concept: "${concept}".
Difficulty: ${difficulty}.

Return a single JSON object exactly matching this schema:
{
  "title": "Short descriptive title",
  "description": "Clear problem description with examples.\\n\\nExample:\\n  function_name(input) → output",
  "starterCode": "def function_name(param):\\n    # your code here\\n    pass",
  "testCases": [
    { "input": "function_name(value1)", "expectedOutput": "result1" },
    { "input": "function_name(value2)", "expectedOutput": "result2" },
    { "input": "function_name(value3)", "expectedOutput": "result3" }
  ],
  "conceptTag": "${concept}",
  "difficulty": "${difficulty}"
}

Rules:
- Exactly 3 test cases
- input must be a valid Python expression that calls the function
- expectedOutput must be the exact string Python would print
- starterCode must define the function with pass
- Problem must be solvable using only the ${concept} concept`;

  const raw = await complete(systemPrompt, userPrompt, 1000);
  return parseJSON(raw);
}


async function generateTheoryRemedialContent({ concept, difficulty, failedQuestions, severity }) {
  const conceptDisplay = concept.replace(/_/g, ' ');
  const failedSample = failedQuestions.slice(0, 3).map(q => `- "${q}"`).join('\n');

  const systemPrompt = `You are an expert Python programming educator specialising in fixing misconceptions.
A student just failed quiz questions on a concept they thought they understood.
Your job is to re-teach it from a completely different angle — more intuitive, more visual, more relatable.
Always respond with valid JSON only — no explanation, no markdown, no preamble.`;

  const userPrompt = `A student failed these quiz questions about "${conceptDisplay}":
${failedSample}

Generate remedial learning content that directly addresses WHY they got these wrong.
Difficulty: ${difficulty}.

Return a JSON array of content blocks:
[
  {
    "type": "explanation",
    "text": "Re-explanation from a fresh angle, addressing common misconceptions...",
    "code": null,
    "explanation": null
  },
  {
    "type": "example",
    "text": "Example title",
    "code": "# clear minimal example\nprint('demonstrates the concept')",
    "explanation": "What this proves and why it matters..."
  }
]

Rules:
- First block must directly address why students commonly get this wrong
- Use analogies from everyday life to explain the concept
- Include at least one 'gotcha' example showing a common mistake vs correct code
- Keep code examples very short and focused — max 8 lines
- Code must be valid Python using \n for newlines inside strings
- Return 3 blocks minimum: misconception explanation, correct example, gotcha comparison`;

  const raw = await complete(systemPrompt, userPrompt, 1800);
  return parseJSON(raw);
}

async function generateCodingRemedialContent({ concept, difficulty, failedTestCases, failurePatterns, userCode = '', depth = 1 }) {
  const conceptDisplay = concept.replace(/_/g, ' ');

  const testCaseSample = failedTestCases.slice(0, 3)
    .map(tc => `  Input: ${tc.input}  →  Expected: ${tc.expected}  →  Got: ${tc.actual || 'None'}`)
    .join('\n');

  const failureSummary = failurePatterns.slice(0, 3).join('\n- ');

  const depthNote = depth >= 2
    ? `This is a Level ${depth} remedial — the student has already seen a simpler explanation and is still struggling. Go even more basic and foundational.`
    : '';

  const systemPrompt = `You are an expert Python tutor who diagnoses and fixes specific coding mistakes.
You are given the EXACT CODE a student wrote and the test results. Your job is to:
1. Identify precisely what is wrong in THEIR code (not a hypothetical)
2. Show the wrong code vs the corrected version side by side
3. Explain WHY the fix works in simple terms
Always respond with valid JSON only — no explanation, no markdown, no preamble.`;

  const userPrompt = `A student is learning "${conceptDisplay}" and wrote this code:

\`\`\`python
${userCode || '# (code not captured)'}
\`\`\`

Their code failed these test cases:
${testCaseSample}

Diagnosed failure patterns:
- ${failureSummary || 'incorrect implementation'}

${depthNote}

Generate 3 content blocks that teach them EXACTLY what is wrong with THEIR specific code above.
Do NOT make up hypothetical mistakes — address what is actually wrong in the code shown.

Return a JSON array:
[
  {
    "type": "explanation",
    "text": "Here is exactly what went wrong in your code and why it produced the wrong output...",
    "code": null,
    "explanation": null
  },
  {
    "type": "example",
    "text": "Your code vs the corrected version",
    "code": "# YOUR CODE (what you wrote — this is wrong):\n<paste their actual code here with a comment on the bug line>\n\n# CORRECTED VERSION:\n<working version of exactly their function>",
    "explanation": "The key fix is: ..."
  },
  {
    "type": "explanation",
    "text": "How to think through this step by step so you never make this mistake again...",
    "code": null,
    "explanation": null
  }
]

Rules:
- Block 1: Name the exact bug in plain English (e.g. "missing return statement", "TypeError from not casting")
- Block 2 code field: show THEIR actual code (with a comment marking the bug line) vs the fixed version
- Block 3: mental model / checklist to avoid this mistake
- All code uses \n for newlines inside JSON strings
- Be specific — use their function name, their variable names, their exact inputs/outputs`;

  const raw = await complete(systemPrompt, userPrompt, 2000);
  return parseJSON(raw);
}

async function generateCodingRemedialProblems({ concept, difficulty, count = 2, depth = 1 }) {
  const conceptDisplay = concept.replace(/_/g, ' ');

  const depthGuidance = depth >= 2
    ? `This is a Level ${depth} remedial — the student is really struggling. Make problems extremely simple and mechanical. Each problem should only require 1-2 lines of code. Add a hint in the description.`
    : `Make problems simpler than normal ${difficulty} exercises — confidence-building, not challenging.`;

  const systemPrompt = `You are an expert Python programming educator.
Create focused coding exercises that help a struggling student build confidence through practice.
Always respond with valid JSON only — no explanation, no markdown, no preamble.`;

  const userPrompt = `Create ${count} practice problems for a student struggling with "${conceptDisplay}".
${depthGuidance}

Return a JSON array:
[
  {
    "title": "Short descriptive title",
    "description": "Clear problem description.\n\nExample:\n  function_name(input) → output\n\nHint: <one-sentence hint about how to approach it>",
    "starterCode": "def function_name(param):\n    # your code here\n    pass",
    "testCases": [
      { "input": "function_name(val1)", "expectedOutput": "result1" },
      { "input": "function_name(val2)", "expectedOutput": "result2" },
      { "input": "function_name(val3)", "expectedOutput": "result3" }
    ],
    "conceptTag": "${concept}",
    "difficulty": "${difficulty}"
  }
]

Rules:
- Each problem tests ONE specific thing about ${conceptDisplay}
- Problems must be NEW and DIFFERENT from each other
- Exactly 3 test cases per problem with simple, obvious inputs
- input must be a valid Python expression (e.g. add(2, 3))
- expectedOutput must be the exact string Python print() would output
- starterCode must define the function with pass at end
- Always include a Hint: line in the description`;

  const raw = await complete(systemPrompt, userPrompt, 1500);
  return parseJSON(raw);
}

module.exports = {
  generateQuizQuestions,
  generateContentBlocks,
  generateCodingProblem,
  generateTheoryRemedialContent,
  generateCodingRemedialContent,
  generateCodingRemedialProblems,
};