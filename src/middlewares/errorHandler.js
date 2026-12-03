function notFound(req, res) { res.status(404).json({ error: 'Ruta no encontrada', path: req.originalUrl }); }
function errorHandler(error, req, res, next) {
  console.error('[error]', error);
  if (res.headersSent) return next(error);
  const status = error.status || (error.name === 'ValidationError' ? 400 : 500);
  res.status(status).json({ error: status === 500 ? 'Error interno del servidor' : error.message, details: status === 500 ? undefined : error.details });
}
module.exports = { notFound, errorHandler };
