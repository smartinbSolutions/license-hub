// Last middleware: every error thrown anywhere ends up here.
export function errorHandler(error, _req, res, _next) {
  // multer reports an oversized upload with its own code.
  const status = error.code === "LIMIT_FILE_SIZE" ? 413 : (error.status ?? 500);
  if (status >= 500) console.error(error);

  res.status(status).json({
    error: error.code === "LIMIT_FILE_SIZE" ? "file_too_large" : (error.message ?? "server_error"),
  });
}
