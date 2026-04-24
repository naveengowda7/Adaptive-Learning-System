const express = require('express');
const {
  startDialogue,
  sendMessage,
  getCheckpoint,
  submitCheckpointQuiz,
} = require('../controllers/dialogue.controller');
const { authenticate } = require('../middleware/auth.middleware');

const router = express.Router();

router.post('/start',          authenticate, startDialogue);
router.post('/message',        authenticate, sendMessage);
router.post('/checkpoint',     authenticate, getCheckpoint);
router.post('/quiz/submit',    authenticate, submitCheckpointQuiz);

module.exports = router;