const express = require('express');
const {
  generateQuiz,
  generateContent,
  generateCoding,
  generateFullModule,
  getStatus,
} = require('../controllers/ai.controller');
const { authenticate } = require('../middleware/auth.middleware');

const router = express.Router();

router.get('/status',           authenticate, getStatus);
router.post('/quiz/generate',   authenticate, generateQuiz);
router.post('/content/generate',authenticate, generateContent);
router.post('/coding/generate', authenticate, generateCoding);
router.post('/module/generate', authenticate, generateFullModule);

module.exports = router;