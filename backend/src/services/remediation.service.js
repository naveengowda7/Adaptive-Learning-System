const Module = require('../models/Module');
const UserProgress = require('../models/UserProgress');
const cerebras = require('./cerebras.service');

async function insertRemedialModule(userId, failedModuleId, remedialModule) {
  const progress = await UserProgress.findOne({ userId });
  if (!progress) return null;

  const path = progress.currentPath.map(id => id.toString());
  const failIdx = path.indexOf(failedModuleId.toString());

  if (failIdx === -1) {
    path.splice(progress.currentPathIndex, 0, remedialModule._id.toString());
  } else {
    path.splice(failIdx, 0, remedialModule._id.toString());
  }

  progress.currentPath = path;
  progress.pathType = 'adaptive';
  progress.pathGeneratedAt = new Date();
  progress.moduleSessions.push({
    moduleId: remedialModule._id,
    status: 'not_started',
    startedAt: null,
  });

  await progress.save();
  return progress;
}


async function generateTheoryRemedialModule({ rootCauses, failedModule, failedQuestions, severity }) {
  const primaryConcept = rootCauses[0];
  const remedialDifficulty = severity === 'severe' ? 'EASY' : 'MEDIUM';
  const conceptDisplay = primaryConcept.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

  const [contentBlocks, quizQuestions] = await Promise.all([
    cerebras.generateTheoryRemedialContent({
      concept: primaryConcept,
      difficulty: remedialDifficulty,
      failedQuestions,
      severity,
    }),
    cerebras.generateQuizQuestions({
      concept: primaryConcept,
      difficulty: remedialDifficulty,
      count: 3,
      context: `This is a remedial quiz. The student failed questions about ${primaryConcept}.
                   Focus on testing conceptual understanding and common misconceptions.`,
    }),
  ]);

  return Module.create({
    moduleTitle: `${conceptDisplay} — Concept Review`,
    difficulty: remedialDifficulty,
    pedagogyType: 'content',
    source: 'ai_remedial',
    remedialType: 'theory',
    concepts: rootCauses,
    contentBlocks,
    quiz: quizQuestions,
    codingProblems: [],
    isActive: true,
    aiMeta: {
      generatedAt: new Date(),
      promptVersion: 'v2-theory-remedial',
      llmModel: process.env.CEREBRAS_MODEL || 'llama3.1-70b',
      triggeredBy: 'quiz_failure',
      failedModuleId: failedModule._id,
      failedModuleTitle: failedModule.moduleTitle,
    },
  });
}

async function triggerTheoryRemediation({ userId, failedModule, remediationPlan, failedQuestions }) {
  if (!remediationPlan?.needs_remediation) return null;

  const targetConcepts =
    remediationPlan.root_causes?.length > 0 ? remediationPlan.root_causes :
      remediationPlan.failed_concepts?.length > 0 ? remediationPlan.failed_concepts :
        failedModule.concepts?.length > 0 ? failedModule.concepts :
          ['general'];

  console.log(`[THEORY REMEDIATION] target concepts: ${targetConcepts.join(', ')} severity=${remediationPlan.severity}`);

  try {
    const remedialModule = await generateTheoryRemedialModule({
      rootCauses: targetConcepts,
      failedModule,
      failedQuestions,
      severity: remediationPlan.severity || 'moderate',
    });

    await insertRemedialModule(userId, failedModule._id, remedialModule);
    console.log(`[THEORY REMEDIATION] Generated fresh "${remedialModule.moduleTitle}" for user ${userId}`);
    return remedialModule;

  } catch (err) {
    console.error('[THEORY REMEDIATION] Failed:', err.message);
    return null;
  }
}

function analyseCodeFailures(failedTestCases) {
  const patterns = [];

  failedTestCases.forEach(tc => {
    const actual = (tc.actual || '').trim();
    const expected = (tc.expected || '').trim();
    const userCode = (tc.userCode || '').toLowerCase();

    if (actual === 'None' || actual === '') {
      if (!userCode.includes('return')) {
        patterns.push('missing return statement — the function runs but never returns a value');
      } else {
        patterns.push('function returns None — return statement may be unreachable or conditional');
      }
    }
    else if (actual.toLowerCase().includes('error') || actual.toLowerCase().includes('traceback')) {
      if (actual.toLowerCase().includes('syntaxerror')) {
        patterns.push('syntax error in code — invalid Python syntax');
      } else if (actual.toLowerCase().includes('typeerror')) {
        patterns.push('TypeError — likely operating on wrong data type (e.g. string instead of int)');
      } else if (actual.toLowerCase().includes('nameerror')) {
        patterns.push('NameError — variable or function not defined before use');
      } else {
        patterns.push(`runtime error: ${actual.split('\\n').pop()}`);
      }
    }
    else if (!isNaN(actual) && !isNaN(expected) && actual !== expected) {
      const diff = Math.abs(Number(actual) - Number(expected));
      if (diff === 1) {
        patterns.push('off-by-one error — calculation is almost right but off by 1');
      } else {
        patterns.push(`wrong calculation — expected ${expected} but got ${actual}`);
      }
    }
    else {
      patterns.push(`wrong output — expected "${expected}" but got "${actual}"`);
    }
  });

  return [...new Set(patterns)];
}

async function generateCodingRemedialModule({ failedConcepts, failedModule, failedTestCases, difficulty, depth = 1, severity = 'moderate' }) {
  const primaryConcept = failedConcepts[0];
  const remedialDifficulty = depth >= 2 ? 'EASY' : difficulty === 'HARD' ? 'MEDIUM' : 'EASY';
  const conceptDisplay = primaryConcept.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  const failurePatterns = analyseCodeFailures(failedTestCases);

  const userCode = failedTestCases.find(tc => tc.userCode)?.userCode || '';

  const [contentBlocks, codingProblems] = await Promise.all([
    cerebras.generateCodingRemedialContent({
      concept: primaryConcept,
      difficulty: remedialDifficulty,
      failedTestCases,
      failurePatterns,
      userCode,        
      depth,
    }),
    cerebras.generateCodingRemedialProblems({
      concept: primaryConcept,
      difficulty: remedialDifficulty,
      count: 2,
      depth,
    }),
  ]);

  const depthLabel = depth >= 2 ? ` (Level ${depth})` : '';

  return Module.create({
    moduleTitle: `${conceptDisplay} — Coding Practice${depthLabel}`,
    difficulty: remedialDifficulty,
    pedagogyType: 'content',
    source: 'ai_remedial',
    remedialType: 'coding',
    concepts: failedConcepts,
    contentBlocks,
    quiz: [],
    codingProblems,
    isActive: true,
    aiMeta: {
      generatedAt: new Date(),
      promptVersion: 'v3-coding-remedial-personal',
      llmModel: process.env.CEREBRAS_MODEL || 'llama3.1-70b',
      triggeredBy: 'code_failure',
      failedModuleId: failedModule._id,
      failedModuleTitle: failedModule.moduleTitle,
      failurePatterns,
      depth,
    },
  });
}

async function triggerCodingRemediation({ userId, failedModule, failedConcepts, failedTestCases, difficulty, depth = 1, severity = 'moderate' }) {
  console.log(`[CODING REMEDIATION] triggered — concepts: ${failedConcepts?.join(', ')}, depth: ${depth}`);
  console.log(`[CODING REMEDIATION] failure patterns:`, analyseCodeFailures(failedTestCases));

  if (!failedConcepts?.length || !failedTestCases?.length) {
    console.log('[CODING REMEDIATION] aborted — no failed concepts or test cases');
    return null;
  }

  try {
    const remedialModule = await generateCodingRemedialModule({
      failedConcepts,
      failedModule,
      failedTestCases,  
      difficulty,
      depth,
    });

    await insertRemedialModule(userId, failedModule._id, remedialModule);
    console.log(`[CODING REMEDIATION] Generated fresh "${remedialModule.moduleTitle}" for user ${userId}`);
    return remedialModule;

  } catch (err) {
    console.error('[CODING REMEDIATION] Failed:', err.message);
    return null;
  }
}

module.exports = {
  triggerTheoryRemediation,
  generateTheoryRemedialModule,
  triggerCodingRemediation,
  generateCodingRemedialModule,
  analyseCodeFailures,
  insertRemedialModule,
};