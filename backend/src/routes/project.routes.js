const express = require('express');
const {
  listProjects, getProject, startProject,
  runStep, submitStep, getStepHint,
  runFinal, submitFinal,
} = require('../controllers/project.controller');
const { authenticate } = require('../middleware/auth.middleware');

const router = express.Router();

router.get('/', authenticate, listProjects);
router.get('/:id', authenticate, getProject);
router.post('/:id/start', authenticate, startProject);
router.post('/:id/steps/:stepNum/run', authenticate, runStep);
router.post('/:id/steps/:stepNum/submit', authenticate, submitStep);
router.post('/:id/steps/:stepNum/hint', authenticate, getStepHint);
router.post('/:id/final/run', authenticate, runFinal);
router.post('/:id/final/submit', authenticate, submitFinal);

module.exports = router;