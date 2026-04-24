const UserProgress = require('../models/UserProgress');
const Module = require('../models/Module');
const { generatePath, generateAdaptivePath } = require('../services/pathGenerator');
const { updateBKT, predictPassProbability, analyseFailure, analyseCodeFailure, getBKTState, getForgettingReport } = require('../services/bkt.service');
const { triggerTheoryRemediation, triggerCodingRemediation } = require('../services/remediation.service');

// GET /api/progress/path
const getPath = async (req, res, next) => {
  try {
    let progress = await UserProgress.findOne({ userId: req.user._id })
      .populate('currentPath', 'moduleTitle difficulty pedagogyType concepts source');

    if (!progress) {
      const pathIds = await generatePath(req.user.pedagogy);
      progress = await UserProgress.create({
        userId: req.user._id, currentPath: pathIds,
        pathGeneratedAt: new Date(), pathType: 'initial',
      });
      await progress.populate('currentPath', 'moduleTitle difficulty pedagogyType concepts source');
    }

    if (progress.currentPath.length === 0) {
      const pathIds = await generatePath(req.user.pedagogy);
      progress.currentPath = pathIds; progress.pathGeneratedAt = new Date();
      await progress.save();
      await progress.populate('currentPath', 'moduleTitle difficulty pedagogyType concepts source');
    }

    const currentModule = progress.currentPath[progress.currentPathIndex] || null;
    let prediction = null;
    if (currentModule?.concepts) {
      prediction = await predictPassProbability(req.user._id, currentModule.concepts, currentModule.difficulty);
    }

    return res.json({
      success: true, message: 'Learning path retrieved',
      data: {
        path: progress.currentPath, currentIndex: progress.currentPathIndex,
        currentModule, totalModules: progress.currentPath.length,
        stats: progress.stats, pathGeneratedAt: progress.pathGeneratedAt,
        pathType: progress.pathType, prediction,
      },
    });
  } catch (err) { next(err); }
};

// POST /api/progress/path/regenerate
const regeneratePath = async (req, res, next) => {
  try {
    const existing = await UserProgress.findOne({ userId: req.user._id });
    const pathIds = await generateAdaptivePath(req.user.pedagogy, existing || {});
    const progress = await UserProgress.findOneAndUpdate(
      { userId: req.user._id },
      { currentPath: pathIds, currentPathIndex: 0, pathGeneratedAt: new Date(), pathType: 'adaptive' },
      { upsert: true, new: true }
    ).populate('currentPath', 'moduleTitle difficulty pedagogyType concepts source');
    return res.json({
      success: true, message: 'Adaptive learning path regenerated',
      data: { path: progress.currentPath, totalModules: progress.currentPath.length, adaptive: true }
    });
  } catch (err) { next(err); }
};

// POST /api/progress/session/start
const startSession = async (req, res, next) => {
  try {
    const { moduleId } = req.body;
    if (!moduleId) return res.status(400).json({ success: false, message: 'moduleId required' });
    const module = await Module.findById(moduleId);
    if (!module) return res.status(404).json({ success: false, message: 'Module not found' });
    let progress = await UserProgress.findOne({ userId: req.user._id });
    if (!progress) progress = await UserProgress.create({ userId: req.user._id });
    let session = progress.moduleSessions.find(s => s.moduleId.toString() === moduleId);
    if (!session) {
      progress.moduleSessions.push({ moduleId, status: 'in_progress', startedAt: new Date() });
    } else if (session.status === 'not_started') {
      session.status = 'in_progress'; session.startedAt = new Date();
    }
    progress.stats.lastActiveAt = new Date();
    await progress.save();
    const prediction = await predictPassProbability(req.user._id, module.concepts, module.difficulty);
    const forgettingReport = await getForgettingReport(req.user._id).catch(() => null);
    const needsReview = forgettingReport?.needs_review || [];
    return res.json({ success: true, message: 'Session started', data: { moduleId, status: 'in_progress', prediction, needsReview } });
  } catch (err) { next(err); }
};

// POST /api/progress/quiz/submit
const submitQuiz = async (req, res, next) => {
  try {
    const { moduleId, answers } = req.body;
    if (!moduleId || !Array.isArray(answers))
      return res.status(400).json({ success: false, message: 'moduleId and answers[] required' });

    const module = await Module.findById(moduleId).select('quiz concepts difficulty moduleTitle pedagogyType');
    if (!module) return res.status(404).json({ success: false, message: 'Module not found' });

    let progress = await UserProgress.findOne({ userId: req.user._id });
    if (!progress) progress = await UserProgress.create({ userId: req.user._id });

    answers.forEach(({ conceptTag, correct }) => progress.updateConceptMastery(conceptTag, correct));

    const totalQ = answers.length;
    const correctCount = answers.filter(a => a.correct).length;
    const score = totalQ > 0 ? Math.round((correctCount / totalQ) * 100) : 0;
    const passed = score >= 70;

    let session = progress.moduleSessions.find(s => s.moduleId.toString() === moduleId);
    if (!session) {
      progress.moduleSessions.push({ moduleId, status: 'in_progress', startedAt: new Date() });
      session = progress.moduleSessions[progress.moduleSessions.length - 1];
    }
    session.quizScore = score;
    session.quizAttempts = (session.quizAttempts || 0) + 1;

    if (passed) {
      session.status = 'completed'; session.completedAt = new Date();
      progress.stats.totalModulesCompleted += 1;
      const pathIds = progress.currentPath.map(id => id.toString());
      const pathIdx = pathIds.indexOf(moduleId);
      if (pathIdx === progress.currentPathIndex)
        progress.currentPathIndex = Math.min(progress.currentPathIndex + 1, progress.currentPath.length - 1);
    }
    progress.stats.totalQuizzesTaken += 1;
    progress.stats.lastActiveAt = new Date();
    await progress.save();

    const bktAnswers = answers.map(a => ({ concept_id: a.conceptTag, correct: a.correct }));
    const bktResult = await updateBKT(req.user._id, bktAnswers);

    let remediationPlan = null;
    let remedialModule = null;
    let remedialDecision = 'none';

    if (!passed) {
      const failedConcepts = [...new Set(answers.filter(a => !a.correct).map(a => a.conceptTag))];
      const failedQuestions = module.quiz
        .filter((q, i) => answers[i] && !answers[i].correct)
        .map(q => q.question);

      remediationPlan = await analyseFailure(req.user._id, module.concepts, failedConcepts, score);

      console.log(`[QUIZ DECISION] score=${score}% predicted_retry=${remediationPlan?.predicted_retry_prob} severity=${remediationPlan?.severity}`);

      //   needs_remediation = false AND score >= 55  → close miss, just retry
      //   needs_remediation = true  AND score >= 60  → borderline, remediate
      //   needs_remediation = true  AND score < 60   → clear gap, always remediate
      //   score < 40 (badly failed)                  → always remediate
      const badlyFailed = score < 40;
      const needsRemediation = remediationPlan?.needs_remediation ?? false;
      const closeMiss = !needsRemediation && score >= 55;

      if (closeMiss) {
        remedialDecision = 'retry';
        console.log(`[QUIZ DECISION] → RETRY (BKT: no gap, score=${score}% is close miss)`);

      } else if (needsRemediation || badlyFailed) {
        remedialDecision = 'remediate';
        remedialModule = await triggerTheoryRemediation({
          userId: req.user._id,
          failedModule: module,
          remediationPlan,
          failedQuestions,
        }).catch(err => { console.error('[THEORY REMEDIATION]', err.message); return null; });

        console.log(`[QUIZ DECISION] → REMEDIATE score=${score}% severity=${remediationPlan?.severity} module=${remedialModule?.moduleTitle}`);

      } else {
        remedialDecision = 'retry';
        console.log(`[QUIZ DECISION] → RETRY (fallback, score=${score}%)`);
      }
    }

    return res.json({
      success: true, message: 'Quiz submitted',
      data: {
        score, correct: correctCount, total: totalQ, passed,
        overallMastery: progress.stats.overallMastery,
        bktMastery: bktResult?.overallMastery ?? null,
        conceptMastery: progress.conceptMastery,
        remediationPlan,
        remedialDecision,                       
        remedialInserted: !!remedialModule,
        remedialModuleId: remedialModule?._id?.toString() ?? null,
        remedialType: remedialModule ? 'theory' : null,
        retryRecommended: remedialDecision === 'retry',     
        predictedRetryProb: remediationPlan?.predicted_retry_prob ?? null,
      },
    });
  } catch (err) { next(err); }
};

// GET /api/progress/mastery
const getMastery = async (req, res, next) => {
  try {
    const progress = await UserProgress.findOne({ userId: req.user._id });
    if (!progress)
      return res.json({ success: true, message: 'No progress yet', data: { conceptMastery: [], overallMastery: 0, stats: {} } });
    const [bktState, forgettingReport] = await Promise.all([
      getBKTState(req.user._id).catch(() => null),
      getForgettingReport(req.user._id).catch(() => null),
    ]);
    return res.json({
      success: true, message: 'Mastery retrieved',
      data: {
        conceptMastery: progress.conceptMastery,
        overallMastery: progress.stats.overallMastery,
        bktState: bktState?.knowledgeState ?? {},
        bktOverall: bktState?.overallMastery ?? null,
        stats: progress.stats,
        forgettingReport, 
      }
    });
  } catch (err) { next(err); }
};



// POST /api/progress/code/submit
// Body: { moduleId, results: [{ conceptTag, passed, input, expected, actual }] }
const submitCode = async (req, res, next) => {
  try {
    const { moduleId, results, depth = 1 } = req.body;
    if (!moduleId || !Array.isArray(results))
      return res.status(400).json({ success: false, message: 'moduleId and results[] required' });

    const module = await Module.findById(moduleId).select('concepts difficulty moduleTitle');
    if (!module) return res.status(404).json({ success: false, message: 'Module not found' });

    let progress = await UserProgress.findOne({ userId: req.user._id });
    if (!progress) progress = await UserProgress.create({ userId: req.user._id });

    let session = progress.moduleSessions.find(s => s.moduleId.toString() === moduleId);
    if (!session) {
      progress.moduleSessions.push({ moduleId, status: 'in_progress', startedAt: new Date() });
      session = progress.moduleSessions[progress.moduleSessions.length - 1];
    }
    const totalTests = results.length;
    const passedTests = results.filter(r => r.passed).length;
    session.codeAttempts = (session.codeAttempts || 0) + 1;
    session.codePassed = passedTests;
    progress.stats.lastActiveAt = new Date();
    await progress.save();

    const bktAnswers = results.map(r => ({ concept_id: r.conceptTag, correct: r.passed }));
    const bktResult = await updateBKT(req.user._id, bktAnswers);

    const codePassed = passedTests === totalTests;
    let remedialModule = null;
    let codeDecision = 'none'; 

    const passRate = totalTests > 0 ? passedTests / totalTests : 0;

    console.log(`[CODE SUBMIT] module=${module.moduleTitle} total=${totalTests} passed=${passedTests} passRate=${(passRate * 100).toFixed(0)}%`);

    if (!codePassed) {
      const failedResults = results.filter(r => !r.passed);
      const failedConcepts = [...new Set(failedResults.map(r => r.conceptTag))];
      const failedTestCases = failedResults.map(r => ({
        input: r.input || '',
        expected: r.expected || '',
        actual: r.actual || '',
        userCode: r.userCode || '',
      }));

      const codeAnalysis = await analyseCodeFailure(
        req.user._id,
        failedConcepts,
        passRate
      );

      console.log(`[CODE DECISION] needs_remediation=${codeAnalysis?.needs_remediation} severity=${codeAnalysis?.severity} avg_knowledge=${codeAnalysis?.avg_knowledge} reasoning="${codeAnalysis?.reasoning}"`);

      if (codeAnalysis?.needs_remediation === false) {
        codeDecision = 'skip';
        console.log('[CODE DECISION] → SKIP — BKT says knowledge is strong, likely a syntax slip');

      } else if (codeAnalysis?.needs_remediation) {
        codeDecision = 'remediate';
        remedialModule = await triggerCodingRemediation({
          userId: req.user._id,
          failedModule: module,
          failedConcepts,
          failedTestCases,
          difficulty: module.difficulty,
          depth,
          severity: codeAnalysis.severity,  
        }).catch(err => { console.error('[CODING REMEDIATION]', err.message); return null; });

        console.log(`[CODE DECISION] → REMEDIATE severity=${codeAnalysis.severity} module=${remedialModule?.moduleTitle}`);
      }
    }

    return res.json({
      success: true,
      message: 'Code results submitted',
      data: {
        totalTests,
        passedTests,
        codePassed,
        passRate: Math.round(passRate * 100),
        bktMastery: bktResult?.overallMastery ?? null,
        codeDecision,       
        remedialInserted: !!remedialModule,
        remedialModuleId: remedialModule?._id?.toString() ?? null,
        remedialType: remedialModule ? 'coding' : null,
      },
    });
  } catch (err) { next(err); }
};

module.exports = { getPath, regeneratePath, startSession, submitQuiz, submitCode, getMastery };