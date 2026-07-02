# Event-Driven Notification Dispatcher

A complete, production-quality, lightweight event-driven notification dispatching system built using Node.js, Express.js, and SQLite (`better-sqlite3`).

---

## Project Overview

This application serves as an asynchronous notification dispatcher. When a client triggers a business event (for example, `order_placed`), the system validates the input parameters, persists the event, initializes a pending notification record, pushes the job to a native in-memory worker queue, and immediately returns a `202 Accepted` response. A background queue worker processes notifications asynchronously with simulated latency and failure rates.

---

## Features

- **Asynchronous Execution**: The HTTP server responds immediately to the client, decoupling client responsiveness from long-running notification tasks.
- **SQLite Database Transaction**: Inserts both the event payload and its default pending notification record inside an atomic transaction using `better-sqlite3`.
- **Startup Worker Resiliency**: Queries the SQLite database on startup for any outstanding `pending` notifications and pushes them back onto the in-memory queue to guarantee delivery after server crashes.
- **Simulation Layer**: Simulates background latency (randomized delay between 500ms and 1000ms) and message delivery failures (10% error rate).
- **Error Handling**: Gracefully handles bad payloads, syntax errors in requests (malformed JSON), validation errors, and database connection dropouts.

---

## Folder Structure

```text
event-driven-notification-dispatcher/
├── src/
│   ├── app.js                    # Express application and middleware setups
│   ├── server.js                 # HTTP server bootstrap and graceful shutdown rules
│   ├── controllers/
│   │   └── eventController.js    # Handles validation, transactions, and immediate response
│   ├── services/
│   │   ├── eventService.js       # Database operations for event insertion
│   │   ├── notificationService.js# Database operations for notification insertion and updates
│   │   └── queueWorker.js        # Array-based queue queueing and async timeout worker loop
│   ├── db/
│   │   ├── database.js           # SQLite connection wrapper using better-sqlite3
│   │   └── schema.sql            # Table structures for events and notifications
│   └── routes/
│       └── eventRoutes.js        # REST routing configuration mapping endpoints
├── architecture-diagram.md       # Full visual representation using a Mermaid diagram
├── README.md                     # Comprehensive product guide
├── package.json                  # Dependencies and run scripts
├── .env.example                  # Template configuration keys
└── .gitignore                    # Version control ignore definitions
```

---

## Technologies

- **Node.js** (v18+)
- **Express.js** (Routing and Middleware)
- **better-sqlite3** (SQLite Driver)
- **dotenv** (Configuration Management)
- **nodemon** (Local Development Reloading)

---

## Setup & Installation

### 1. Install Dependencies
Run the following command in the project root to install the necessary node modules:
```bash
npm install
```

### 2. Configure Environment variables
Create a `.env` file in the project root. You can copy the template from `.env.example`:
```bash
cp .env.example .env
```
Inside `.env`, verify your configurations:
```ini
PORT=3000
DB_PATH=db.sqlite
NODE_ENV=development
```

### 3. Database Initialization
No manual SQL scripts need to be run! The database helper (`src/db/database.js`) automatically reads `src/db/schema.sql` and populates the schema inside `db.sqlite` on startup if the tables do not already exist.

---

## Running the Application

### Development Mode (with hot-reload)
```bash
npm run dev
```

### Production Mode
```bash
npm start
```

---

## API Documentation

### Register Business Event
Creates a new tracking log and enqueues a notification task for processing in the background.

* **URL**: `/api/v1/events`
* **Method**: `POST`
* **Headers**: `Content-Type: application/json`

#### Request Body
```json
{
  "event_type": "order_placed",
  "recipient": "user@example.com",
  "data": {
    "order_id": 101
  }
}
```

#### Successful Response (HTTP 202 Accepted)
```json
{
  "message": "Event accepted for processing",
  "tracking_id": 1,
  "notification_id": 1,
  "status": "pending"
}
```

#### Validation Error (HTTP 400 Bad Request)
Returned if `event_type` or `recipient` is missing from the payload.
```json
{
  "error": "event_type and recipient are required"
}
```

#### Malformed JSON Payload (HTTP 400 Bad Request)
Returned if the client payload represents invalid JSON.
```json
{
  "error": "Invalid JSON format"
}
```

#### Server Error (HTTP 500 Internal Server Error)
Returned on database connection dropouts or query failures.
```json
{
  "error": "Internal server error"
}
```

---

## Queue Explanation & Flow

1. **Enqueueing**: The request body validation occurs. If successful, the event and pending notification records are saved within a SQLite transaction.
2. **Accepting**: The `notification_id` and metadata are pushed into a native JavaScript array (`queue` in `queueWorker.js`).
3. **Response**: An HTTP `202 Accepted` is returned instantly.
4. **Worker Check**: The background worker detects the updated queue. It shifts the first notification from the array.
5. **Simulation**: The worker fires a `setTimeout` with a randomized delay between `500ms` and `1000ms`.
6. **Processing**: After the timeout resolves, a random number simulates a `10%` failure rate:
   - **On Success (90%)**: The status is updated to `completed` in the database.
   - **On Failure (10%)**: The status is updated to `failed`, and `retry_count` increments in the database.
7. **Recursion**: The loop calls itself to inspect and drain the remainder of the queue.

---

## Error Handling Scenarios

- **Missing event_type or recipient**: Monitored by route controllers. Rejects requests with HTTP 400.
- **Invalid JSON**: Handled by app-level JSON middleware catcher. Intercepts SyntaxErrors and responds with HTTP 400.
- **Database Insert Failures**: If writing to the SQLite database fails, the transaction is rolled back, the message is not enqueued, and HTTP 500 is returned.
- **Database Update Failures**: Wrapped inside `try/catch` blocks inside the background worker so that failed database writes do not crash the Node.js server.
- **Queue Processing Failures**: If any runtime error occurs while handling an isolated queue item, the worker catches it, logs it, and executes the next job.

---

## Assumptions

- **Single Process Environment**: The in-memory array queue does not share memory across multiple server processes (e.g. PM2 cluster mode).
- **Restart Recovery**: Since we query the database for `pending` status entries at start-up, we assume that any notification that was in the queue but did not finish processing before shutdown was left as `pending` (which is true because the worker only updates status to `completed` or `failed` AFTER processing).

---

## Limitations

- **Memory Constraints**: High traffic spikes will cause the in-memory array to grow. Without memory constraints, this could lead to Out of Memory (OOM) failures under heavy loads.
- **Non-Distributed**: Not suitable for multi-node deployments. If scaled horizontally, each node has its own isolated queue.
- **No Advanced Retries**: Failed notifications remain as `failed` with an incremented `retry_count`. A production system would implement backoff schedules to retry failures.
