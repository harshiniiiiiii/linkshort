export class HttpError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function errorHandler(err, _req, res, _next) {
  const status = err.statusCode || 500;
  const message = err.message || "Internal Server Error";
  if (status >= 500) {
    console.error("[ServerError]", err);
  }
  res.status(status).json({
    success: false,
    message,
  });
}
