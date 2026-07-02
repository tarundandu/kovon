const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

// Ensure dotenv is loaded (if not already loaded in entrypoint)
require('dotenv').config();

const dbPath = process.env.DB_PATH || 'db.sqlite';

let db;
try {
  db = new Database(dbPath);
  
  // Enable foreign key constraints
  db.pragma('foreign_keys = ON');
  
  // Read and execute schema
  const schemaPath = path.join(__dirname, 'schema.sql');
  if (fs.existsSync(schemaPath)) {
    const schema = fs.readFileSync(schemaPath, 'utf8');
    db.exec(schema);
  } else {
    console.warn(`Schema file not found at ${schemaPath}. Database initialized without schema.`);
  }
} catch (error) {
  console.error('Failed to initialize the database:', error);
  throw error;
}

module.exports = db;
