const express = require('express');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');
const fs = require('fs');
const healthRoutes = require('./routes/health.routes');
const notesRoutes = require('./routes/notes.routes');
const tagsRoutes = require('./routes/tags.routes');

const app = express();

app.disable('x-powered-by');
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(express.json({ limit: '1mb' }));
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

app.use('/api/health', healthRoutes);
app.use('/api/notes', notesRoutes);
app.use('/api/tags', tagsRoutes);

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API route not found' });
});

// In production Express serves the built Vue app from client/dist.
const clientDist = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get(/.*/, (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

app.use((error, _req, res, _next) => {
  const status = Number(error.status) || 500;
  res.status(status).json({
    error: status >= 500 ? 'Internal server error' : error.message
  });
});

module.exports = app;
