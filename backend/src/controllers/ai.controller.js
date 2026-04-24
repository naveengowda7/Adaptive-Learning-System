const Module   = require('../models/Module');
const cerebras = require('../services/cerebras.service');

// POST /api/ai/quiz/generate
// Body: { moduleId, concept, difficulty, count }
// Generates AI quiz questions and appends them to the module
const generateQuiz = async (req, res, next) => {
  try {
    const { moduleId, concept, difficulty = 'MEDIUM', count = 3 } = req.body;

    if (!moduleId || !concept) {
      return res.status(400).json({ success: false, message: 'moduleId and concept are required' });
    }

    const module = await Module.findById(moduleId);
    if (!module) return res.status(404).json({ success: false, message: 'Module not found' });

    const questions = await cerebras.generateQuizQuestions({
      concept,
      difficulty,
      count: Math.min(count, 5),
      existingQuestions: module.quiz,
    });

    module.quiz.push(...questions);
    module.aiMeta.generatedAt   = new Date();
    module.aiMeta.llmModel      = process.env.CEREBRAS_MODEL || 'llama3.1-70b';
    module.aiMeta.promptVersion = 'v1';
    await module.save();

    return res.status(201).json({
      success: true,
      message: `Generated ${questions.length} quiz questions`,
      data: { questions, totalQuiz: module.quiz.length },
    });
  } catch (err) {
    if (err.response?.status === 401) {
      return res.status(502).json({ success: false, message: 'Invalid Cerebras API key' });
    }
    next(err);
  }
};

// POST /api/ai/content/generate
// Body: { moduleId, concept, difficulty }
const generateContent = async (req, res, next) => {
  try {
    const { moduleId, concept, difficulty = 'MEDIUM' } = req.body;

    if (!moduleId || !concept) {
      return res.status(400).json({ success: false, message: 'moduleId and concept are required' });
    }

    const module = await Module.findById(moduleId);
    if (!module) return res.status(404).json({ success: false, message: 'Module not found' });

    const blocks = await cerebras.generateContentBlocks({ concept, difficulty });

    module.contentBlocks.push(...blocks);
    module.aiMeta.generatedAt = new Date();
    module.aiMeta.llmModel    = process.env.CEREBRAS_MODEL || 'llama3.1-70b';
    await module.save();

    return res.status(201).json({
      success: true,
      message: `Generated ${blocks.length} content blocks`,
      data: { blocks, totalBlocks: module.contentBlocks.length },
    });
  } catch (err) {
    if (err.response?.status === 401) {
      return res.status(502).json({ success: false, message: 'Invalid Cerebras API key' });
    }
    next(err);
  }
};

// POST /api/ai/coding/generate 
// Body: { moduleId, concept, difficulty }
const generateCoding = async (req, res, next) => {
  try {
    const { moduleId, concept, difficulty = 'MEDIUM' } = req.body;

    if (!moduleId || !concept) {
      return res.status(400).json({ success: false, message: 'moduleId and concept are required' });
    }

    const module = await Module.findById(moduleId);
    if (!module) return res.status(404).json({ success: false, message: 'Module not found' });

    const problem = await cerebras.generateCodingProblem({ concept, difficulty });

    module.codingProblems.push(problem);
    module.aiMeta.generatedAt = new Date();
    module.aiMeta.llmModel    = process.env.CEREBRAS_MODEL || 'llama3.1-70b';
    await module.save();

    return res.status(201).json({
      success: true,
      message: 'Generated coding problem',
      data: { problem, totalProblems: module.codingProblems.length },
    });
  } catch (err) {
    if (err.response?.status === 401) {
      return res.status(502).json({ success: false, message: 'Invalid Cerebras API key' });
    }
    next(err);
  }
};

// POST /api/ai/module/generate 
// Generates a full AI module from scratch
// Body: { concept, difficulty, pedagogyType }
const generateFullModule = async (req, res, next) => {
  try {
    const { concept, difficulty = 'MEDIUM', pedagogyType = 'content' } = req.body;

    if (!concept) {
      return res.status(400).json({ success: false, message: 'concept is required' });
    }

    // Generate all parts in parallel
    const [contentBlocks, quizQuestions, codingProblem] = await Promise.all([
      cerebras.generateContentBlocks({ concept, difficulty }),
      cerebras.generateQuizQuestions({ concept, difficulty, count: 5 }),
      cerebras.generateCodingProblem({ concept, difficulty }),
    ]);

    const module = await Module.create({
      moduleTitle:    `${concept.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())} — AI Generated`,
      difficulty,
      pedagogyType,
      source:         'ai_generated',
      concepts:       [concept],
      contentBlocks,
      quiz:           quizQuestions,
      codingProblems: [codingProblem],
      aiMeta: {
        generatedAt:   new Date(),
        promptVersion: 'v1',
        llmModel:      process.env.CEREBRAS_MODEL || 'llama3.1-70b',
      },
    });

    return res.status(201).json({
      success: true,
      message: 'AI module generated successfully',
      data: { module },
    });
  } catch (err) {
    if (err.response?.status === 401) {
      return res.status(502).json({ success: false, message: 'Invalid Cerebras API key' });
    }
    next(err);
  }
};

//GET /api/ai/status 
const getStatus = async (req, res) => {
  const hasKey = !!(process.env.CEREBRAS_API_KEY && process.env.CEREBRAS_API_KEY !== 'your_cerebras_api_key_here');
  return res.json({
    success: true,
    message: 'AI service status',
    data: {
      available: hasKey,
      model:     process.env.CEREBRAS_MODEL || 'llama3.1-70b',
      message:   hasKey ? 'Cerebras API key configured' : 'No Cerebras API key — add CEREBRAS_API_KEY to .env.development',
    },
  });
};

module.exports = { generateQuiz, generateContent, generateCoding, generateFullModule, getStatus };