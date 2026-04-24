const express = require('express');
const { exportStudents, exportBKT, exportSessions, exportConcepts, exportProjects } = require('../controllers/export.controller');
const { authenticate } = require('../middleware/auth.middleware');

const router = express.Router();

router.get('/students', authenticate, exportStudents);
router.get('/bkt', authenticate, exportBKT);
router.get('/sessions', authenticate, exportSessions);
router.get('/concepts', authenticate, exportConcepts);
router.get('/projects', authenticate, exportProjects);

module.exports = router;