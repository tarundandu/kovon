const http = require('http');
const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const PORT = 3000;
const BASE_URL = `http://localhost:${PORT}/api/v1/events`;
const DB_FILE = path.resolve(__dirname, 'db.sqlite');

// Helper function to send HTTP POST requests
function postRequest(payloadStr, headers = {}) {
  return new Promise((resolve, reject) => {
    const parsedUrl = new URL(BASE_URL);
    const options = {
      hostname: parsedUrl.hostname,
      port: parsedUrl.port,
      path: parsedUrl.pathname,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payloadStr),
        ...headers
      }
    };

    const req = http.request(options, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => body += chunk);
      res.on('end', () => {
        try {
          resolve({
            statusCode: res.statusCode,
            body: JSON.parse(body)
          });
        } catch (e) {
          resolve({
            statusCode: res.statusCode,
            body: body
          });
        }
      });
    });

    req.on('error', (e) => reject(e));
    req.write(payloadStr);
    req.end();
  });
}

async function runTests() {
  console.log('--- Starting API Verification Tests ---');

  // Test 1: Successful event dispatch
  try {
    const payload = JSON.stringify({
      event_type: 'order_placed',
      recipient: 'user@example.com',
      data: { order_id: 101 }
    });
    console.log('Test 1: Sending valid event registration request...');
    const res = await postRequest(payload);
    console.log('Test 1 Response Code:', res.statusCode);
    console.log('Test 1 Response Body:', res.body);

    if (res.statusCode !== 202) {
      throw new Error(`Expected HTTP 202, got ${res.statusCode}`);
    }
    if (!res.body.tracking_id || !res.body.notification_id || res.body.status !== 'pending') {
      throw new Error('Response payload is missing tracking_id, notification_id, or has wrong status');
    }
    console.log('Test 1 PASS!\n');
  } catch (error) {
    console.error('Test 1 FAIL:', error.message);
    process.exit(1);
  }

  // Test 2: Validation failure (missing recipient)
  try {
    const payload = JSON.stringify({
      event_type: 'order_placed',
      data: { order_id: 101 }
    });
    console.log('Test 2: Sending request with missing recipient...');
    const res = await postRequest(payload);
    console.log('Test 2 Response Code:', res.statusCode);
    console.log('Test 2 Response Body:', res.body);

    if (res.statusCode !== 400) {
      throw new Error(`Expected HTTP 400, got ${res.statusCode}`);
    }
    if (res.body.error !== 'event_type and recipient are required') {
      throw new Error(`Expected specific validation error message, got: ${res.body.error}`);
    }
    console.log('Test 2 PASS!\n');
  } catch (error) {
    console.error('Test 2 FAIL:', error.message);
    process.exit(1);
  }

  // Test 3: Invalid JSON payload
  try {
    const malformedPayload = '{"event_type": "order_placed", "recipient": "user@example.com", "data": { "order_id": 101 '; // Missing closing brackets
    console.log('Test 3: Sending malformed JSON payload...');
    const res = await postRequest(malformedPayload);
    console.log('Test 3 Response Code:', res.statusCode);
    console.log('Test 3 Response Body:', res.body);

    if (res.statusCode !== 400) {
      throw new Error(`Expected HTTP 400, got ${res.statusCode}`);
    }
    if (res.body.error !== 'Invalid JSON format') {
      throw new Error(`Expected "Invalid JSON format" error message, got: ${res.body.error}`);
    }
    console.log('Test 3 PASS!\n');
  } catch (error) {
    console.error('Test 3 FAIL:', error.message);
    process.exit(1);
  }

  // Test 4: Database check for worker status update
  try {
    console.log('Test 4: Waiting 1.5 seconds for background worker to process enqueued jobs...');
    await new Promise(resolve => setTimeout(resolve, 1500));

    console.log(`Test 4: Reading SQLite database directly at ${DB_FILE}...`);
    if (!fs.existsSync(DB_FILE)) {
      throw new Error(`Database file not found at path: ${DB_FILE}`);
    }

    const db = new Database(DB_FILE);
    const notifications = db.prepare('SELECT id, event_id, recipient, channel, status, retry_count FROM notifications').all();
    console.log('Notifications in Database:');
    console.table(notifications);

    const hasPending = notifications.some(n => n.status === 'pending');
    if (hasPending) {
      throw new Error('Background worker did not process all enqueued jobs; some are still "pending"');
    }

    const allProcessed = notifications.every(n => n.status === 'completed' || n.status === 'failed');
    if (!allProcessed) {
      throw new Error('Database notifications contain invalid status');
    }

    console.log('Test 4 PASS! Background processing verified.\n');
  } catch (error) {
    console.error('Test 4 FAIL:', error.message);
    process.exit(1);
  }

  console.log('--- All Verification Tests Passed Successfully! ---');
  process.exit(0);
}

runTests();
