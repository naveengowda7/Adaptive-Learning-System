const Module = require('../models/Module');

//  GET /api/modules
const listModules = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(50, parseInt(req.query.limit) || 20);
    const skip = (page - 1) * limit;

    const filter = { isActive: true };
    if (req.query.pedagogy) filter.pedagogyType = req.query.pedagogy;
    if (req.query.difficulty) filter.difficulty = req.query.difficulty;
    if (req.query.concept) filter.concepts = req.query.concept;

    const [items, total] = await Promise.all([
      Module.find(filter)
        .select('-contentBlocks -quiz -codingProblems')
        .sort({ createdAt: 1 })
        .skip(skip)
        .limit(limit),
      Module.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      message: 'Modules retrieved',
      data: {
        items,
        total,
        page,
        pages: Math.ceil(total / limit),
        limit,
      },
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/modules/:id
const getModule = async (req, res, next) => {
  try {
    const module = await Module.findById(req.params.id);

    if (!module) {
      return res.status(404).json({
        success: false,
        message: 'Module not found',
      });
    }

    if (!module.isActive) {
      return res.status(404).json({
        success: false,
        message: 'Module is not active',
      });
    }

    return res.json({
      success: true,
      message: 'Module retrieved',
      data: { module },
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/modules
const createModule = async (req, res, next) => {
  try {
    const module = await Module.create(req.body);
    return res.status(201).json({
      success: true,
      message: 'Module created',
      data: { module },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { listModules, getModule, createModule };