
module.exports = (err, req, res, next) => {
  const status = err.statusCode || 500;
  const message = err.message || 'Internal server error';
  const errors = err.errors || [];

  console.error(
    `[${new Date().toISOString()}] ${req.method} ${req.path} — ${status}: ${message}`
  );

  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'field';
    return res.status(409).json({
      success: false,
      message: `${field} already in use`,
      errors: [{ field, message: `This ${field} is already registered` }],
    });
  }

  if (err.name === 'ValidationError') {
    const validationErrors = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    return res.status(422).json({
      success: false,
      message: 'Validation failed',
      errors: validationErrors,
    });
  }

  return res.status(status).json({ success: false, message, errors });
};