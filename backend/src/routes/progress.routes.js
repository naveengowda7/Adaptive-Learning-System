const express = require('express');
const {
  getPath,
  regeneratePath,
  startSession,
  submitQuiz,
  submitCode,
  getMastery,
} = require('../controllers/progress.controller');
const { authenticate } = require('../middleware/auth.middleware');

const router = express.Router();

router.get('/path',               authenticate, getPath);
router.post('/path/regenerate',   authenticate, regeneratePath);
router.post('/session/start',     authenticate, startSession);
router.post('/quiz/submit',       authenticate, submitQuiz);
router.post('/code/submit',       authenticate, submitCode);
router.get('/mastery',            authenticate, getMastery);

module.exports = router;