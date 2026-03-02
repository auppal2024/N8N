const logger = require("./logger");

/**
 * Global Error Handler Middleware
 * Processes error context, logs correctly, and stays alive
 */
const errorHandler = (err, req, res, next) => {
  const statusCode = err.statusCode || 500;
  const message = err.message || "Internal Server Error";

  logger.error(message, {
    statusCode,
    stack: err.stack,
    path: req.originalUrl,
    method: req.method,
    body: req.body,
  });

  res.status(statusCode).json({
    status: "error",
    statusCode,
    message,
    ...(process.env.NODE_ENV === "development" && { stack: err.stack }),
  });
};

module.exports = errorHandler;
