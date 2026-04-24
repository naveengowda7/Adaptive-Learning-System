const Project = require('../models/Project');
const { evaluateProject } = require('../services/project.service');
const { generateProjectSteps, updateBKTFromStep } = require('../services/projectSteps.service');
const axios = require('axios');

const SANDBOX_URL = process.env.SANDBOX_URL || 'http://sandbox:5001';

async function runSandbox(code, testCases) {
  const res = await axios.post(`${SANDBOX_URL}/run`, {
    language: 'python', code,
    testCases: testCases.map(tc => ({ input: tc.input, expectedOutput: tc.expectedOutput })),
  }, { timeout: 15000 });
  return (res.data.data?.results || []).map((r, i) => ({
    ...r, description: testCases[i]?.description || '',
  }));
}

// GET /api/projects
const listProjects = async (req, res, next) => {
  try {
    const projects = await Project.find({ isActive: true })
      .select('title clusterName clusterConcepts difficulty description source studentProgress')
      .sort({ difficulty: 1, createdAt: 1 });

    const userId = req.user._id.toString();
    const withProgress = projects.map(p => {
      const sp = p.studentProgress?.find(s => s.userId.toString() === userId);
      return {
        _id: p._id,
        title: p.title,
        clusterName: p.clusterName,
        clusterConcepts: p.clusterConcepts,
        difficulty: p.difficulty,
        description: p.description,
        source: p.source,
        started: sp?.started || false,
        completed: sp?.completed || false,
        currentStep: sp?.currentStep || 1,
        stepsCompleted: sp?.stepsCompleted?.length || 0,
        totalSteps: sp?.steps?.length || null,
        bestScore: sp?.finalAttempts?.length
          ? Math.max(...sp.finalAttempts.map(a => a.overallScore))
          : null,
      };
    });

    return res.json({ success: true, data: { projects: withProgress, total: withProgress.length } });
  } catch (err) { next(err); }
};

// GET /api/projects/:id
const getProject = async (req, res, next) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ success: false, message: 'Project not found' });

    const userId = req.user._id.toString();
    const sp = project.studentProgress?.find(s => s.userId.toString() === userId);

    return res.json({
      success: true,
      data: {
        project: {
          _id: project._id,
          title: project.title,
          clusterName: project.clusterName,
          clusterConcepts: project.clusterConcepts,
          difficulty: project.difficulty,
          description: project.description,
          requirements: project.requirements,
          finalTestCases: project.finalTestCases,
          finalStarterCode: project.finalStarterCode,
          source: project.source,
        },
        studentProgress: sp ? {
          started: sp.started,
          completed: sp.completed,
          currentStep: sp.currentStep,
          stepsCompleted: sp.stepsCompleted,
          steps: sp.steps,
          finalCodeSoFar: sp.finalCodeSoFar,
          finalAttempts: sp.finalAttempts,
          stepsGenerated: sp.steps?.length > 0,
        } : null,
      },
    });
  } catch (err) { next(err); }
};

// POST /api/projects/:id/start
const startProject = async (req, res, next) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ success: false, message: 'Project not found' });

    const userId = req.user._id.toString();
    let sp = project.studentProgress?.find(s => s.userId.toString() === userId);

    if (sp?.started && sp?.steps?.length > 0) {
      return res.json({
        success: true,
        message: 'Resuming existing project',
        data: {
          steps: sp.steps,
          currentStep: sp.currentStep,
          stepsCompleted: sp.stepsCompleted,
          finalCodeSoFar: sp.finalCodeSoFar,
          resumed: true,
        },
      });
    }

    console.log(`[PROJECT] Generating steps for "${project.title}" user=${userId}`);
    const steps = await generateProjectSteps({ project, userId });

    if (!sp) {
      project.studentProgress.push({
        userId: req.user._id, started: true, startedAt: new Date(),
        currentStep: 1, stepsCompleted: [], steps, finalCodeSoFar: '',
        stepsGeneratedAt: new Date(),
      });
    } else {
      sp.started = true; sp.startedAt = new Date();
      sp.steps = steps; sp.stepsGeneratedAt = new Date();
      sp.currentStep = 1; sp.stepsCompleted = [];
    }

    await project.save();
    console.log(`[PROJECT] Generated ${steps.length} steps for "${project.title}"`);

    return res.json({
      success: true,
      message: `Generated ${steps.length} personalised steps`,
      data: { steps, currentStep: 1, stepsCompleted: [], finalCodeSoFar: '', resumed: false },
    });
  } catch (err) { next(err); }
};

// POST /api/projects/:id/steps/:stepNum/run
const runStep = async (req, res, next) => {
  try {
    const { code } = req.body;
    const stepNum = parseInt(req.params.stepNum);
    if (!code) return res.status(400).json({ success: false, message: 'code required' });

    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ success: false, message: 'Project not found' });

    const sp = project.studentProgress?.find(s => s.userId.toString() === req.user._id.toString());
    const step = sp?.steps?.find(s => s.stepNumber === stepNum);
    if (!step) return res.status(404).json({ success: false, message: 'Step not found' });

    const results = await runSandbox(code, step.testCases);
    const allPassed = results.every(r => r.passed);

    return res.json({
      success: true,
      data: { results, allPassed, passed: allPassed, testsPassed: results.filter(r => r.passed).length, testsTotal: results.length },
    });
  } catch (err) {
    if (err.code === 'ECONNREFUSED') return res.status(503).json({ success: false, message: 'Sandbox unreachable.' });
    next(err);
  }
};

// POST /api/projects/:id/steps/:stepNum/submit
const submitStep = async (req, res, next) => {
  try {
    const { code } = req.body;
    const stepNum = parseInt(req.params.stepNum);
    if (!code) return res.status(400).json({ success: false, message: 'code required' });

    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ success: false, message: 'Project not found' });

    const userId = req.user._id.toString();
    const sp = project.studentProgress?.find(s => s.userId.toString() === userId);
    const step = sp?.steps?.find(s => s.stepNumber === stepNum);
    if (!step) return res.status(404).json({ success: false, message: 'Step not found' });

    const results = await runSandbox(code, step.testCases);
    const allPassed = results.every(r => r.passed);
    const passed = allPassed || results.filter(r => r.passed).length >= Math.ceil(results.length * 0.6);

    let stepAttempt = sp.stepAttempts?.find(a => a.stepNumber === stepNum);
    if (!stepAttempt) {
      sp.stepAttempts.push({
        userId: req.user._id, stepNumber: stepNum,
        submittedCode: code, passed, attempts: 1,
        testsPassed: results.filter(r => r.passed).length,
        testsTotal: results.length,
        completedAt: passed ? new Date() : null,
      });
    } else {
      stepAttempt.attempts += 1;
      stepAttempt.submittedCode = code;
      stepAttempt.testsPassed = results.filter(r => r.passed).length;
      stepAttempt.testsTotal = results.length;
      if (passed && !stepAttempt.passed) {
        stepAttempt.passed = true;
        stepAttempt.completedAt = new Date();
      }
    }

    if (passed) {
      if (!sp.stepsCompleted.includes(stepNum)) sp.stepsCompleted.push(stepNum);
      sp.finalCodeSoFar = code;
      const nextStep = sp.steps.find(s => s.stepNumber === stepNum + 1);
      if (nextStep) sp.currentStep = stepNum + 1;
      else {
        sp.currentStep = sp.steps.length + 1; 
      }

      await updateBKTFromStep(req.user._id, step.concept, true);
    } else {
      await updateBKTFromStep(req.user._id, step.concept, false);
    }

    await project.save();

    const nonOptionalSteps = sp.steps.filter(s => !s.isOptional).map(s => s.stepNumber);
    const allStepsDone = nonOptionalSteps.every(n => sp.stepsCompleted.includes(n));

    return res.json({
      success: true,
      data: {
        passed, results,
        testsPassed: results.filter(r => r.passed).length,
        testsTotal: results.length,
        nextStep: passed ? sp.currentStep : stepNum,
        allStepsDone,
        stepsCompleted: sp.stepsCompleted,
      },
    });
  } catch (err) { next(err); }
};

// POST /api/projects/:id/steps/:stepNum/hint
const getStepHint = async (req, res, next) => {
  try {
    const { userMessage, history = [] } = req.body;
    const stepNum = parseInt(req.params.stepNum);

    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ success: false, message: 'Project not found' });

    const sp = project.studentProgress?.find(s => s.userId.toString() === req.user._id.toString());
    const step = sp?.steps?.find(s => s.stepNumber === stepNum);
    if (!step) return res.status(404).json({ success: false, message: 'Step not found' });

    const CEREBRAS_BASE_URL = process.env.CEREBRAS_BASE_URL || 'https://api.cerebras.ai/v1';
    const client = axios.create({
      baseURL: CEREBRAS_BASE_URL,
      headers: { 'Authorization': `Bearer ${process.env.CEREBRAS_API_KEY}`, 'Content-Type': 'application/json' },
      timeout: 20000,
    });

    const systemPrompt = `You are a Socratic Python tutor helping a student with a guided project step.
Step: "${step.title}"
Concept being taught: ${step.concept}
Step task: ${step.task}
Socratic hint prepared: ${step.hint}

RULES:
- ONLY discuss this specific step and its concept
- Never give the complete solution
- Guide with questions, not answers
- Keep response under 80 words
- End with exactly one question`;

    const messages = [...history.slice(-6), { role: 'user', content: userMessage || 'I need help with this step.' }];
    const res2 = await client.post('/chat/completions', {
      model: process.env.CEREBRAS_MODEL || 'llama3.1-70b',
      max_tokens: 250, temperature: 0.7,
      messages: [{ role: 'system', content: systemPrompt }, ...messages],
    });

    return res.json({
      success: true,
      data: { response: res2.data.choices[0].message.content.trim() },
    });
  } catch (err) { next(err); }
};

// POST /api/projects/:id/final/run
const runFinal = async (req, res, next) => {
  try {
    const { code } = req.body;
    if (!code) return res.status(400).json({ success: false, message: 'code required' });
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ success: false, message: 'Project not found' });
    const results = await runSandbox(code, project.finalTestCases);
    return res.json({ success: true, data: { results, allPassed: results.every(r => r.passed), passed: results.filter(r => r.passed).length, total: results.length } });
  } catch (err) { next(err); }
};

// POST /api/projects/:id/final/submit
const submitFinal = async (req, res, next) => {
  try {
    const { code } = req.body;
    if (!code) return res.status(400).json({ success: false, message: 'code required' });

    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ success: false, message: 'Project not found' });

    const testResults = await runSandbox(code, project.finalTestCases).catch(() => []);
    const evaluation = await evaluateProject({ userId: req.user._id, project: { ...project.toObject(), clusterConcepts: project.clusterConcepts }, code, testResults });

    const sp = project.studentProgress?.find(s => s.userId.toString() === req.user._id.toString());
    if (sp) {
      sp.finalAttempts.push({
        userId: req.user._id, submittedCode: code,
        testsPassed: evaluation.testsPassed, testsTotal: evaluation.testsTotal,
        correctnessScore: evaluation.correctnessScore, conceptUsageScore: evaluation.conceptUsageScore,
        codeQualityScore: evaluation.codeQualityScore, overallScore: evaluation.overallScore,
        feedback: evaluation.feedback, passed: evaluation.passed, bktState: evaluation.bktState,
      });
      if (evaluation.passed) { sp.completed = true; sp.completedAt = new Date(); }
    }
    await project.save();

    return res.json({
      success: true,
      message: evaluation.passed ? 'Project complete!' : 'Good effort — keep improving!',
      data: {
        testResults, testsPassed: evaluation.testsPassed, testsTotal: evaluation.testsTotal,
        correctnessScore: evaluation.correctnessScore, conceptUsageScore: evaluation.conceptUsageScore,
        codeQualityScore: evaluation.codeQualityScore, overallScore: evaluation.overallScore,
        passed: evaluation.passed, threshold: evaluation.threshold, feedback: evaluation.feedback,
      },
    });
  } catch (err) { next(err); }
};

module.exports = { listProjects, getProject, startProject, runStep, submitStep, getStepHint, runFinal, submitFinal };