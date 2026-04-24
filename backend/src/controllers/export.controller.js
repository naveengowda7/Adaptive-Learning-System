/*
 GET /api/export/students     — all students summary
 GET /api/export/bkt          — BKT knowledge states per student per concept
 GET /api/export/sessions     — per-module session data
 GET /api/export/projects     — project attempt data
 GET /api/export/full         — everything in one ZIP (uses json2csv)
*/

const UserProgress = require('../models/UserProgress');
const User = require('../models/User');
const Project = require('../models/Project');
const axios = require('axios');
const path = require('path');
const fs = require('fs');

const ML_URL = process.env.ML_SERVICE_URL || 'http://ml-service:5000';

function toCSV(rows) {
  if (!rows.length) return '';
  const headers = Object.keys(rows[0]);
  const escape = v => {
    if (v === null || v === undefined) return '';
    const s = String(v);
    return s.includes(',') || s.includes('"') || s.includes('\n')
      ? `"${s.replace(/"/g, '""')}"`
      : s;
  };
  const lines = [
    headers.join(','),
    ...rows.map(r => headers.map(h => escape(r[h])).join(','))
  ];
  return lines.join('\n');
}

function sendCSV(res, filename, csv) {
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(csv);
}

// GET /api/export/students
const exportStudents = async (req, res, next) => {
  try {
    const users = await User.find({}).select('displayName email createdAt lastLoginAt');
    const progresses = await UserProgress.find({});

    const rows = users.map(u => {
      const prog = progresses.find(p => p.userId.toString() === u._id.toString());
      return {
        studentId: u._id.toString(),
        displayName: u.displayName,
        email: u.email,
        registeredAt: u.createdAt?.toISOString() || '',
        lastLoginAt: u.lastLoginAt?.toISOString() || '',
        totalModulesCompleted: prog?.stats?.totalModulesCompleted || 0,
        totalQuizzesTaken: prog?.stats?.totalQuizzesTaken || 0,
        overallMastery: prog?.stats?.overallMastery || 0,
        conceptsSeen: prog?.conceptMastery?.length || 0,
        currentPathIndex: prog?.currentPathIndex || 0,
        pathType: prog?.pathType || 'initial',
        lastActiveAt: prog?.stats?.lastActiveAt?.toISOString() || '',
      };
    });

    sendCSV(res, 'students.csv', toCSV(rows));
  } catch (err) { next(err); }
};

// GET /api/export/bkt
const exportBKT = async (req, res, next) => {
  try {
    const users = await User.find({}).select('displayName email');
    const rows = [];

    for (const u of users) {
      try {
        const { data } = await axios.get(`${ML_URL}/bkt/state/${u._id}`, { timeout: 5000 });
        if (data.success && data.data.knowledgeState) {
          const state = data.data.knowledgeState;
          Object.entries(state).forEach(([concept, pL]) => {
            rows.push({
              studentId: u._id.toString(),
              displayName: u.displayName,
              email: u.email,
              concept,
              p_L: typeof pL === 'object' ? (pL.p_l ?? pL) : pL,
              overallBKT: data.data.overallMastery || 0,
              exportedAt: new Date().toISOString(),
            });
          });
        }
      } catch { /* BKT state may not exist for new users */ }
    }

    if (!rows.length) {
      rows.push({ studentId: '', displayName: 'No BKT data yet', email: '', concept: '', p_L: '', overallBKT: '', exportedAt: '' });
    }

    sendCSV(res, 'bkt_states.csv', toCSV(rows));
  } catch (err) { next(err); }
};

// GET /api/export/sessions
const exportSessions = async (req, res, next) => {
  try {
    const users = await User.find({}).select('displayName email');
    const progresses = await UserProgress.find({}).populate('moduleSessions.moduleId', 'moduleTitle difficulty pedagogyType concepts');
    const rows = [];

    for (const prog of progresses) {
      const user = users.find(u => u._id.toString() === prog.userId.toString());
      for (const s of prog.moduleSessions) {
        rows.push({
          studentId: prog.userId.toString(),
          displayName: user?.displayName || '',
          email: user?.email || '',
          moduleId: s.moduleId?.toString() || s.moduleId,
          moduleTitle: s.moduleId?.moduleTitle || '',
          difficulty: s.moduleId?.difficulty || '',
          pedagogyType: s.moduleId?.pedagogyType || '',
          status: s.status,
          quizScore: s.quizScore ?? '',
          quizAttempts: s.quizAttempts || 0,
          codeAttempts: s.codeAttempts || 0,
          codePassed: s.codePassed ?? '',
          startedAt: s.startedAt?.toISOString() || '',
          completedAt: s.completedAt?.toISOString() || '',
          timeSpentSecs: s.timeSpentSecs || 0,
        });
      }
    }

    sendCSV(res, 'sessions.csv', toCSV(rows));
  } catch (err) { next(err); }
};

// GET /api/export/concepts
const exportConcepts = async (req, res, next) => {
  try {
    const users = await User.find({}).select('displayName email');
    const progresses = await UserProgress.find({});
    const rows = [];

    for (const prog of progresses) {
      const user = users.find(u => u._id.toString() === prog.userId.toString());
      for (const c of prog.conceptMastery) {
        rows.push({
          studentId: prog.userId.toString(),
          displayName: user?.displayName || '',
          email: user?.email || '',
          concept: c.conceptId,
          emaMastery: c.masteryScore,
          attempts: c.attempts,
          correctCount: c.correctCount,
          accuracy: c.attempts > 0 ? (c.correctCount / c.attempts).toFixed(4) : '',
          lastAttemptedAt: c.lastAttemptedAt?.toISOString() || '',
        });
      }
    }

    sendCSV(res, 'concept_mastery.csv', toCSV(rows));
  } catch (err) { next(err); }
};

// GET /api/export/projects
const exportProjects = async (req, res, next) => {
  try {
    const users = await User.find({}).select('displayName email');
    const projects = await Project.find({});
    const rows = [];

    for (const proj of projects) {
      for (const a of proj.attempts) {
        const user = users.find(u => u._id.toString() === a.userId.toString());
        rows.push({
          studentId: a.userId.toString(),
          displayName: user?.displayName || '',
          email: user?.email || '',
          projectId: proj._id.toString(),
          projectTitle: proj.title,
          clusterName: proj.clusterName,
          difficulty: proj.difficulty,
          submittedAt: a.submittedAt?.toISOString() || '',
          testsPassed: a.testsPassed,
          testsTotal: a.testsTotal,
          correctnessScore: a.correctnessScore,
          conceptUsageScore: a.conceptUsageScore,
          codeQualityScore: a.codeQualityScore,
          overallScore: a.overallScore,
          passed: a.passed,
          feedbackSummary: a.feedback?.summary || '',
        });
      }
    }

    if (!rows.length) {
      rows.push({ studentId: '', displayName: 'No project attempts yet', projectTitle: '', overallScore: '', passed: '' });
    }

    sendCSV(res, 'project_attempts.csv', toCSV(rows));
  } catch (err) { next(err); }
};

module.exports = { exportStudents, exportBKT, exportSessions, exportConcepts, exportProjects };