const express = require('express');
const { listModules, getModule, createModule } = require('../controllers/module.controller');
const { authenticate } = require('../middleware/auth.middleware');

const router = express.Router();

router.get('/', authenticate, listModules);
router.get('/:id', authenticate, getModule);
router.post('/', authenticate, createModule);

module.exports = router;