function notFoundHandler(req, res) {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.originalUrl} not found.`
    }
  });
}

function errorHandler(err, req, res, _next) {
  const statusCode = err.statusCode || err.status || 500;
  const code = err.code || (statusCode >= 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR');

  // Avoid leaking internal stack traces or sensitive details to clients
  const safeMessage =
    statusCode >= 500 && !err.expose
      ? 'An unexpected server error occurred. Please try again.'
      : err.message || 'Request failed.';

  if (statusCode >= 500) {
    console.error(`[EVOLVIA-API] ${req.method} ${req.originalUrl} -> ${statusCode}: ${err.message}`);
  }

  res.status(statusCode).json({
    error: {
      code,
      message: safeMessage
    }
  });
}

module.exports = { notFoundHandler, errorHandler };
