/*
 Routes:
   POST /api/dialogue/start         — get opening prompt for a module
   POST /api/dialogue/message       — send a message, get Socratic response
   POST /api/dialogue/checkpoint    — generate checkpoint quiz from dialogue
   POST /api/dialogue/quiz/submit   — submit checkpoint quiz (60% threshold)
 */

const Module = require('../models/Module');
const UserProgress = require('../models/UserProgress');
const {
  processDialogueMessage,
  generateOpeningPrompt,
  generateCheckpointQuiz,
  updateBKTFromDialogue,
} = require('../services/dialogue.service');
const { getBKTState, updateBKT } = require('../services/bkt.service');

// POST /api/dialogue/start
const startDialogue = async (req, res, next) => {
  try {
    const { moduleId } = req.body;
    if (!moduleId) return res.status(400).json({ success: false, message: 'moduleId required' });

    const module = await Module.findById(moduleId).select('moduleTitle concepts difficulty pedagogyType');
    if (!module) return res.status(404).json({ success: false, message: 'Module not found' });

    const bktState = await getBKTState(req.user._id).catch(() => null);
    const primaryConcept = module.concepts[0];
    const bktKnowledge = bktState?.knowledgeState?.[primaryConcept] ?? 0.15;

    const opening = await generateOpeningPrompt({
      concept: primaryConcept,
      difficulty: module.difficulty,
      moduleConcepts: module.concepts,
    });

    let progress = await UserProgress.findOne({ userId: req.user._id });
    if (!progress) progress = await UserProgress.create({ userId: req.user._id });
    let session = progress.moduleSessions.find(s => s.moduleId.toString() === moduleId);
    if (!session) {
      progress.moduleSessions.push({ moduleId, status: 'in_progress', startedAt: new Date() });
    }
    progress.stats.lastActiveAt = new Date();
    await progress.save();

    return res.json({
      success: true,
      data: {
        opening,
        concept: primaryConcept,
        concepts: module.concepts,
        difficulty: module.difficulty,
        moduleTitle: module.moduleTitle,
        bktKnowledge: round4(bktKnowledge),
      },
    });
  } catch (err) { next(err); }
};

// POST /api/dialogue/message
const sendMessage = async (req, res, next) => {
  try {
    const { moduleId, userMessage, history = [], exchangeCount = 0 } = req.body;
    if (!moduleId || !userMessage)
      return res.status(400).json({ success: false, message: 'moduleId and userMessage required' });

    const module = await Module.findById(moduleId).select('concepts difficulty moduleTitle');
    if (!module) return res.status(404).json({ success: false, message: 'Module not found' });

    const bktState = await getBKTState(req.user._id).catch(() => null);
    const primaryConcept = module.concepts[0];
    const bktKnowledge = bktState?.knowledgeState?.[primaryConcept] ?? 0.15;

    const result = await processDialogueMessage({
      userMessage,
      concept: primaryConcept,
      moduleConcepts: module.concepts,
      difficulty: module.difficulty,
      history,
      bktKnowledge,
      exchangeCount,
    });

    let newBKTState = null;
    if (result.showsUnderstanding) {
      newBKTState = await updateBKTFromDialogue(
        req.user._id.toString(),
        primaryConcept,
        true
      );
    }

    return res.json({
      success: true,
      data: {
        response: result.response,
        classification: result.classification,
        showsUnderstanding: result.showsUnderstanding,
        stuck: result.stuck,
        readyForCheckpoint: result.readyForCheckpoint,
        currentPL: round4(bktKnowledge),
        estimatedPL: result.estimatedPL,
        newOverallMastery: newBKTState?.overallMastery ?? null,
      },
    });
  } catch (err) { next(err); }
};

// POST /api/dialogue/checkpoint
// Generates a 3-question checkpoint quiz from the dialogue history
const getCheckpoint = async (req, res, next) => {
  try {
    const { moduleId, dialogueHistory = [] } = req.body;
    if (!moduleId) return res.status(400).json({ success: false, message: 'moduleId required' });

    const module = await Module.findById(moduleId).select('concepts difficulty');
    if (!module) return res.status(404).json({ success: false, message: 'Module not found' });

    const questions = await generateCheckpointQuiz({
      concept: module.concepts[0],
      difficulty: module.difficulty,
      dialogueHistory,
    });

    return res.json({
      success: true,
      data: {
        questions,
        passThreshold: 60,   
        totalQuestions: questions.length,
      },
    });
  } catch (err) { next(err); }
};

// POST /api/dialogue/quiz/submit 
// Submit checkpoint quiz — 60% pass threshold
const submitCheckpointQuiz = async (req, res, next) => {
  try {
    const { moduleId, answers } = req.body;
    if (!moduleId || !Array.isArray(answers))
      return res.status(400).json({ success: false, message: 'moduleId and answers[] required' });

    const module = await Module.findById(moduleId).select('concepts difficulty moduleTitle codingProblems');
    if (!module) return res.status(404).json({ success: false, message: 'Module not found' });

    let progress = await UserProgress.findOne({ userId: req.user._id });
    if (!progress) progress = await UserProgress.create({ userId: req.user._id });

    const totalQ = answers.length;
    const correctCount = answers.filter(a => a.correct).length;
    const score = totalQ > 0 ? Math.round((correctCount / totalQ) * 100) : 0;
    const passed = score >= 60;

    answers.forEach(({ conceptTag, correct }) => {
      if (conceptTag) progress.updateConceptMastery(conceptTag, correct);
    });

    let session = progress.moduleSessions.find(s => s.moduleId.toString() === moduleId);
    if (!session) {
      progress.moduleSessions.push({ moduleId, status: 'in_progress', startedAt: new Date() });
      session = progress.moduleSessions[progress.moduleSessions.length - 1];
    }
    session.quizScore = score;
    session.quizAttempts = (session.quizAttempts || 0) + 1;

    if (passed) {
      session.status = 'completed';
      session.completedAt = new Date();
      progress.stats.totalModulesCompleted += 1;
      const pathIds = progress.currentPath.map(id => id.toString());
      const pathIdx = pathIds.indexOf(moduleId);
      if (pathIdx !== -1 && pathIdx === progress.currentPathIndex)
        progress.currentPathIndex = Math.min(progress.currentPathIndex + 1, progress.currentPath.length - 1);
    }

    progress.stats.totalQuizzesTaken += 1;
    progress.stats.lastActiveAt = new Date();
    await progress.save();

    const bktAnswers = answers.map(a => ({
      concept_id: a.conceptTag || module.concepts[0],
      correct: a.correct,
    }));
    await updateBKT(req.user._id, bktAnswers).catch(() => { });

    return res.json({
      success: true,
      data: {
        score,
        correct: correctCount,
        total: totalQ,
        passed,
        passThreshold: 60,
        hasCode: module.codingProblems?.length > 0,
        overallMastery: progress.stats.overallMastery,
      },
    });
  } catch (err) { next(err); }
};

function round4(n) { return Math.round(n * 10000) / 10000; }

module.exports = { startDialogue, sendMessage, getCheckpoint, submitCheckpointQuiz };