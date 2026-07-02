require('dotenv').config();
const app = require('./app');
const queueWorker = require('./services/queueWorker');

const PORT = process.env.PORT || 3000;

// Initialize background worker (re-enqueues database 'pending' notifications)
queueWorker.initializeWorker();

// Start HTTP Server
const server = app.listen(PORT, () => {
  console.log(`====================================================`);
  console.log(` Event-Driven Notification Dispatcher Active`);
  console.log(` Running on Port : ${PORT}`);
  console.log(` Environment     : ${process.env.NODE_ENV || 'development'}`);
  console.log(` DB File Path    : ${process.env.DB_PATH || 'db.sqlite'}`);
  console.log(`====================================================`);
});

// Graceful shutdown handling
const shutdown = () => {
  console.log('\n[Server] Shutting down gracefully...');
  server.close(() => {
    console.log('[Server] HTTP server closed.');
    
    // Close database connection
    try {
      const db = require('./db/database');
      db.close();
      console.log('[Database] Connection closed.');
    } catch (err) {
      console.error('[Database] Error closing connection:', err);
    }
    
    process.exit(0);
  });
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
