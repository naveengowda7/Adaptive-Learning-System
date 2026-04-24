/**
 * Dialogue Service — Socratic Query-Based Learning Engine
 *
 * Implements a Socratic dialogue system where the student asks questions
 * and the system guides them to answers through follow-up questions,
 * never giving direct answers immediately.
 *
 * Three layers:
 *   1. Question Classifier  — what kind of question is this?
 *   2. Socratic Responder   — generate a guiding response based on BKT state
 *   3. Stuck Detector       — after 2-3 exchanges with no progress, give a hint
 *
 * BKT Integration:
 *   - Each exchange where the student demonstrates understanding → BKT update
 *   - Dialogue answers are a softer signal than quiz answers (0.7x weight)
 *   - When p(L) crosses 0.65 → trigger checkpoint quiz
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

async function completeDialogue(systemPrompt, messages, maxTokens = 800) {
  const response = await client.post('/chat/completions', {
    model:      CEREBRAS_MODEL,
    max_tokens: maxTokens,
    messages:   [
      { role: 'system', content: systemPrompt },
      ...messages,
    ],
    temperature: 0.75,
  });
  return response.data.choices[0].message.content.trim();
}

async function classifyQuestion(question, concept) {
  const systemPrompt = `You are classifying a student's question about Python programming.
Return ONLY a JSON object — no explanation, no markdown.`;

  const userPrompt = `The student is learning about "${concept}" and asked:
"${question}"

Classify this question and assess if the student's message shows any understanding.

Return exactly:
{
  "type": "conceptual" | "why" | "how" | "debug" | "off_topic" | "answer_attempt",
  "shows_understanding": true | false,
  "key_concept_mentioned": "the main concept they're asking about or attempting",
  "confidence": "low" | "medium" | "high"
}

Types:
- conceptual: asking what something is ("what is a return statement?")
- why: asking why something exists or works ("why do we need return?")
- how: asking how to use something ("how do I use return?")
- debug: asking why code doesn't work ("why is my function returning None?")
- answer_attempt: student is answering a question the system asked them
- off_topic: not related to the concept being learned`;

  try {
    const raw      = await completeDialogue(systemPrompt, [{ role: 'user', content: userPrompt }], 200);
    const cleaned  = raw.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    return JSON.parse(jsonrepair(cleaned));
  } catch {
    return { type: 'conceptual', shows_understanding: false, key_concept_mentioned: concept, confidence: 'low' };
  }
}

function isStudentStuck(history) {
  if (history.length < 6) return false; 

  const recentStudentMsgs = history
    .filter(m => m.role === 'user')
    .slice(-3)
    .map(m => m.content.toLowerCase());

  const stuckPhrases = [
    'i dont know', "i don't know", 'not sure', 'no idea',
    'confused', 'lost', "don't understand", 'what do you mean',
    'still dont get', "still don't get", 'help', '?',
  ];

  const stuckCount = recentStudentMsgs.filter(msg =>
    stuckPhrases.some(phrase => msg.includes(phrase))
  ).length;

  return stuckCount >= 2;
}

function buildSocraticSystemPrompt(concept, difficulty, bktKnowledge, exchangeCount, isStuck) {
  const knowledgeLevel =
    bktKnowledge < 0.30 ? 'very low' :
    bktKnowledge < 0.50 ? 'low' :
    bktKnowledge < 0.70 ? 'moderate' : 'good';

  const approach =
    isStuck ? 'direct' :       
    bktKnowledge < 0.30 ? 'analogy_first' :    
    bktKnowledge < 0.60 ? 'leading_question' : 
    'challenge';               
  const stuckNote = isStuck
    ? `The student has been stuck for several exchanges. Shift to a more direct approach:
       give a clear concrete hint or brief explanation, then ask ONE simple follow-up question.
       Do NOT keep asking questions without any explanation — that is frustrating.`
    : '';

  return `You are a Socratic Python tutor teaching "${concept}" to a student.

HARD RULE — SCOPE: You ONLY discuss Python programming and this concept: "${concept}".
If the student asks about ANYTHING unrelated to Python or this concept (health, personal advice,
other subjects, news, opinions, etc.) respond with exactly:
"I can only help with Python and ${concept.replace(/_/g,' ')} here. What would you like to know about it?"
Do NOT engage with off-topic content in any way.

Your teaching philosophy (for on-topic questions only):
- NEVER give the full answer directly (unless the student is stuck after 3+ exchanges)
- Always respond with a guiding question or a hint that nudges them toward the answer
- Keep responses SHORT — 2-4 sentences maximum
- Use simple language, be encouraging and warm

Student knowledge level: ${knowledgeLevel} (BKT p(L) = ${bktKnowledge.toFixed(2)})
Current approach: ${approach}
Exchange number: ${exchangeCount}

${stuckNote}

Approach guidelines:
- analogy_first: Start with a real-world analogy, then ask them to map it to code
- leading_question: Ask a question that contains a hint about the answer
- challenge: They probably know it — ask them to guess or explain in their own words
- direct: Give a clear explanation + one practice question

IMPORTANT:
- End EVERY on-topic response with exactly ONE question
- Keep responses under 100 words
- Never say "Great question!" or similar filler phrases`;
}

async function processDialogueMessage({
  userMessage,
  concept,
  moduleConcepts,
  difficulty,
  history,        
  bktKnowledge,     
  exchangeCount,
}) {
  const classification = await classifyQuestion(userMessage, concept);

  const stuck = isStudentStuck([...history, { role: 'user', content: userMessage }]);

  const systemPrompt = buildSocraticSystemPrompt(
    concept, difficulty, bktKnowledge, exchangeCount, stuck
  );

  const messages = [
    ...history,
    { role: 'user', content: userMessage },
  ];

  const response = await completeDialogue(systemPrompt, messages, 300);

  const showsUnderstanding =
    classification.type !== 'off_topic' &&
    (classification.shows_understanding || classification.type === 'answer_attempt');

  const estimatedNewPL = showsUnderstanding
    ? Math.min(1.0, bktKnowledge + 0.05) 
    : bktKnowledge;

  const readyForCheckpoint = estimatedNewPL >= 0.65 && exchangeCount >= 4;

  console.log(`[DIALOGUE] concept=${concept} type=${classification.type} stuck=${stuck} p(L)=${bktKnowledge.toFixed(2)} exchange=${exchangeCount} checkpoint=${readyForCheckpoint}`);

  return {
    response,
    classification,
    showsUnderstanding,
    stuck,
    readyForCheckpoint,
    estimatedPL: round4(estimatedNewPL),
  };
}

// Generate opening prompt for query-based module
async function generateOpeningPrompt({ concept, difficulty, moduleConcepts }) {
  const conceptDisplay = concept.replace(/_/g, ' ');
  const systemPrompt   = `You are a Socratic Python tutor.
Generate a SHORT opening prompt to start a dialogue-based learning session.
The prompt should spark curiosity and invite the student to ask questions.
Keep it under 50 words. End with an open question. No filler phrases.`;

  const userPrompt = `The student is about to learn "${conceptDisplay}" in Python.
Related concepts in this module: ${moduleConcepts.join(', ')}.
Difficulty: ${difficulty}.

Write an engaging opening prompt that makes the student curious and want to ask questions.
Do NOT explain the concept — just intrigue them.`;

  try {
    return await completeDialogue(systemPrompt, [{ role: 'user', content: userPrompt }], 150);
  } catch {
    return `You're about to explore "${conceptDisplay}" in Python. What do you already know about it, or what are you curious to find out?`;
  }
}

// Generate checkpoint quiz (3 questions, 60% pass)
async function generateCheckpointQuiz({ concept, difficulty, dialogueHistory }) {
  const topics = dialogueHistory
    .filter(m => m.role === 'assistant')
    .slice(-4)
    .map(m => m.content)
    .join(' ');

  const systemPrompt = `You are a Python educator.
Generate a short checkpoint quiz based on a Socratic dialogue session.
Always respond with valid JSON only — no explanation, no markdown.`;

  const userPrompt = `A student just completed a Socratic dialogue about "${concept}".
Topics covered in the dialogue: "${topics.slice(0, 500)}"
Difficulty: ${difficulty}

Generate 3 multiple-choice questions that test what was discussed.
Make questions slightly easier than normal — pass threshold is 60%, not 70%.

Return a JSON array:
[
  {
    "question": "What does a return statement do?",
    "options": [
      "Sends a value out of the function",
      "Prints a value to the screen",
      "Defines a variable",
      "Ends the program"
    ],
    "correctAnswer": "Sends a value out of the function",
    "conceptTag": "${concept}"
  }
]

CRITICAL RULES:
- correctAnswer must be the EXACT FULL TEXT of one of the options — NOT a letter like "A"
- options must be an array of 4 full-text strings
- One and only one option must exactly match correctAnswer
- Questions must directly test concepts discussed in the dialogue
- No trick questions`;

  try {
    const raw     = await completeDialogue(systemPrompt, [{ role: 'user', content: userPrompt }], 1000);
    const cleaned = raw.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    return JSON.parse(jsonrepair(cleaned));
  } catch (err) {
    console.error('[DIALOGUE] checkpoint quiz generation failed:', err.message);
    return [];
  }
}

// BKT update for dialogue exchange
async function updateBKTFromDialogue(userId, concept, showsUnderstanding) {
  try {
    const { data } = await axios.post(`${ML_URL}/bkt/update`, {
      userId,
      answers: [{
        concept_id:         concept,
        correct:            showsUnderstanding,
        source:             'dialogue',  
      }],
    }, { timeout: 5000 });
    return data.success ? data.data : null;
  } catch (err) {
    console.warn('[DIALOGUE BKT]', err.message);
    return null;
  }
}

function round4(n) { return Math.round(n * 10000) / 10000; }

module.exports = {
  processDialogueMessage,
  generateOpeningPrompt,
  generateCheckpointQuiz,
  updateBKTFromDialogue,
  classifyQuestion,
};