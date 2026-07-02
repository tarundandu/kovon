const express = require('express');
const eventRoutes = require('./routes/eventRoutes');

const app = express();

// Parse JSON request bodies
app.use(express.json());

// Middleware to intercept JSON syntax parsing errors (Invalid JSON case)
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    console.error('[Error] Invalid JSON payload received:', err.message);
    return res.status(400).json({ error: 'Invalid JSON format' });
  }
  next(err);
});

// Mount routes
app.use('/api/v1', eventRoutes);

// Fallback 404 route for unknown endpoints
app.use((req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

// Fallback 500 error handling middleware
app.use((err, req, res, next) => {
  console.error('[Global Error Handler] Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

module.exports = app;
