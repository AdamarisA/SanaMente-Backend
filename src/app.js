const express = require('express');
const corsMiddleware = require('./middlewares/cors');
const sqlRoutes = require('./routes/sql/financial.routes');
const clinicalRoutes = require('./routes/nosql/clinical.routes');
const authRoutes = require('./routes/auth.routes');
const { authenticate } = require('./middlewares/authenticate');
const { notFound, errorHandler } = require('./middlewares/errorHandler');

const app = express();
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (req, res) => res.json({ ok: true, service: 'sanamente-backend' }));
app.use('/api/auth', authRoutes);
app.use('/api/sql', authenticate, sqlRoutes);
app.use('/api/nosql', authenticate, clinicalRoutes);
app.use(notFound);
app.use(errorHandler);

module.exports = app;
