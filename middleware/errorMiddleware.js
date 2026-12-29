const notFoundHandler = (req, res) => {
  return res.status(404).json({
    success: false,
    message: `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan`
  });
};

const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  if (
    err.type === "entity.parse.failed" ||
    (err instanceof SyntaxError && (err.status === 400 || err.statusCode === 400))
  ) {
    return res.status(400).json({
      success: false,
      message: "Format JSON pada request body tidak valid"
    });
  }

  console.error("Unhandled error:", err);

  if (err.name === "SequelizeValidationError") {
    return res.status(400).json({
      success: false,
      message:
        err.errors && err.errors[0]
          ? err.errors[0].message
          : "Validasi data gagal"
    });
  }

  if (err.name === "SequelizeUniqueConstraintError") {
    return res.status(409).json({
      success: false,
      message:
        err.errors && err.errors[0]
          ? err.errors[0].message
          : "Data duplikat terdeteksi"
    });
  }

  const statusCode = err.statusCode || err.status || 500;
  const message =
    statusCode === 500 ? "Terjadi kesalahan pada server" : err.message;

  return res.status(statusCode).json({
    success: false,
    message
  });
};

module.exports = {
  notFoundHandler,
  errorHandler
};
