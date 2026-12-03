const auth = require('../models/auth.models');

async function authenticate(req, res, next) {
  const token = req.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return res.status(401).json({ error: 'Inicia sesión para continuar.' });
  try {
    req.account = await auth.getAccountFromToken(token);
    next();
  } catch (error) { next(error); }
}

function requireRoles(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.account?.role)) {
      return res.status(403).json({ error: 'Tu cuenta no tiene permiso para realizar esta acción.' });
    }
    next();
  };
}

module.exports = { authenticate, requireRoles };