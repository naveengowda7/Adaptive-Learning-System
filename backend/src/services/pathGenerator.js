const axios = require('axios');
const ConceptGraph = require('../models/ConceptGraph');
const Module = require('../models/Module');

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://ml-service:5000';

async function topoSort(conceptIds) {
  const nodes = await ConceptGraph.find({ conceptId: { $in: conceptIds } });
  const nodeMap = {};
  nodes.forEach(n => { nodeMap[n.conceptId] = n; });

  const inDegree = {};
  const adjList = {};
  conceptIds.forEach(c => { inDegree[c] = 0; adjList[c] = []; });

  conceptIds.forEach(c => {
    const node = nodeMap[c];
    if (!node) return;
    node.prerequisites.forEach(pre => {
      if (conceptIds.includes(pre)) {
        adjList[pre].push(c);
        inDegree[c] = (inDegree[c] || 0) + 1;
      }
    });
  });

  const queue = conceptIds.filter(c => inDegree[c] === 0);
  const sorted = [];
  while (queue.length > 0) {
    const c = queue.shift();
    sorted.push(c);
    (adjList[c] || []).forEach(dep => {
      inDegree[dep] -= 1;
      if (inDegree[dep] === 0) queue.push(dep);
    });
  }
  conceptIds.forEach(c => { if (!sorted.includes(c)) sorted.push(c); });
  return sorted;
}

async function buildPrereqMap(modules) {
  const allConcepts = [...new Set(modules.flatMap(m => m.concepts))];
  const nodes = await ConceptGraph.find({ conceptId: { $in: allConcepts } });
  const nodeMap = {};
  nodes.forEach(n => { nodeMap[n.conceptId] = n; });

  const prereqMap = {};
  modules.forEach(mod => {
    const prereqs = new Set();
    mod.concepts.forEach(c => {
      const node = nodeMap[c];
      if (node) node.prerequisites.forEach(p => prereqs.add(p));
    });
    prereqMap[mod._id.toString()] = [...prereqs];
  });
  return prereqMap;
}

async function generatePath(pedagogy) {
  const DIFF_ORDER = { EASY: 0, MEDIUM: 1, HARD: 2 };
  const modules = await Module.find({ pedagogyType: pedagogy, isActive: true, source: 'curriculum' })
    .select('_id concepts difficulty moduleTitle');

  if (modules.length === 0) return [];

  const allConcepts = [...new Set(modules.flatMap(m => m.concepts))];
  const sortedConcepts = await topoSort(allConcepts);
  const conceptRank = {};
  sortedConcepts.forEach((c, i) => { conceptRank[c] = i; });

  const scored = modules.map(mod => ({
    mod,
    minRank: Math.min(...mod.concepts.map(c => conceptRank[c] ?? 999)),
  }));

  scored.sort((a, b) => {
    if (a.minRank !== b.minRank) return a.minRank - b.minRank;
    return DIFF_ORDER[a.mod.difficulty] - DIFF_ORDER[b.mod.difficulty];
  });

  return scored.map(({ mod }) => mod._id);
}

async function generateAdaptivePath(pedagogy, userProgress) {
  const modules = await Module.find({ pedagogyType: pedagogy, isActive: true, source: 'curriculum' })
    .select('_id concepts difficulty moduleTitle pedagogyType');

  if (modules.length === 0) return [];

  const conceptMastery = {};
  (userProgress.conceptMastery || []).forEach(cm => {
    conceptMastery[cm.conceptId] = cm.masteryScore;
  });

  const sessionMap = {};
  (userProgress.moduleSessions || []).forEach(s => {
    sessionMap[s.moduleId.toString()] = {
      status: s.status,
      quizScore: s.quizScore,
      quizAttempts: s.quizAttempts,
    };
  });

  const prereqMap = await buildPrereqMap(modules);

  const moduleDocs = modules.map(m => ({
    _id: m._id.toString(),
    concepts: m.concepts,
    difficulty: m.difficulty,
  }));

  try {
    const response = await axios.post(
      `${ML_SERVICE_URL}/adapt/rank`,
      { modules: moduleDocs, conceptMastery, sessions: sessionMap, prereqMap, epsilon: 0.15 },
      { timeout: 8000 }
    );

    if (response.data.success) {
      const rankedIds = response.data.data.rankedModuleIds;
      const idMap = {};
      modules.forEach(m => { idMap[m._id.toString()] = m._id; });
      return rankedIds.map(id => idMap[id]).filter(Boolean);
    }
  } catch (err) {
    console.warn('[PATH] ML service unavailable, falling back to topo sort:', err.message);
  }

  return generatePath(pedagogy);
}

async function sendRewardSignal(module, quizScore, conceptMastery, sessionMap, prereqMap) {
  try {
    const { _build_features_js } = require('./featureBuilder');
    const features = buildFeatureVector(module, conceptMastery, sessionMap, prereqMap);
    const reward = quizScore / 100.0;

    await axios.post(
      `${ML_SERVICE_URL}/adapt/train`,
      { samples: [{ features, reward }] },
      { timeout: 5000 }
    );
  } catch (err) {
    console.warn('[ML] Could not send reward signal:', err.message);
  }
}

function buildFeatureVector(module, conceptMastery, sessionMap, prereqMap) {
  const DIFF_ENC = { EASY: 0.0, MEDIUM: 0.5, HARD: 1.0 };
  const concepts = module.concepts || [];
  const modId = module._id.toString();

  const masteries = concepts.map(c => conceptMastery[c] || 0);
  const masteryAvg = masteries.length ? masteries.reduce((a, b) => a + b, 0) / masteries.length : 0;
  const masteryMin = masteries.length ? Math.min(...masteries) : 0;

  const session = sessionMap[modId] || {};
  const quizNorm = (session.quizScore || 0) / 100.0;
  const attempts = Math.min((session.quizAttempts || 0) / 5.0, 1.0);
  const completed = session.status === 'completed' ? 1.0 : 0.0;

  const prereqs = prereqMap[modId] || [];
  const prereqMasteries = prereqs.map(c => conceptMastery[c] || 0);
  const prereqAvg = prereqMasteries.length
    ? prereqMasteries.reduce((a, b) => a + b, 0) / prereqMasteries.length
    : 1.0;

  return [
    masteryAvg,
    masteryMin,
    quizNorm,
    attempts,
    DIFF_ENC[module.difficulty] || 0.5,
    completed,
    prereqAvg,
  ];
}

module.exports = { generatePath, generateAdaptivePath, topoSort, buildFeatureVector };