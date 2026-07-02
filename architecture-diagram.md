# System Architecture Diagram

This diagram displays the lifecycle of an incoming business event from the client request down to database storage, response returning, queuing, and background asynchronous processing.

```mermaid
sequenceDiagram
    autonumber
    actor Client
    participant API as Express API
    participant DB as SQLite DB
    participant Queue as In-Memory Queue
    participant Worker as Background Worker

    Client->>API: POST /api/v1/events (event_type, recipient, data)
    activate API
    Note over API: Validate Request<br/>(event_type & recipient required)
    
    alt Validation Fails
        API-->>Client: Return HTTP 400 Bad Request
    else Validation Succeeds
        API->>DB: Start Transaction
        API->>DB: Save Event (payload stringified)
        DB-->>API: tracking_id (event_id)
        API->>DB: Create Notification (status: 'pending', channel: 'email')
        DB-->>API: notification_id
        API->>DB: Commit Transaction
        
        API->>Queue: Push notification
        API-->>Client: Return HTTP 202 Accepted (tracking_id, notification_id, status)
        deactivate API
    end

    Note over Queue, Worker: Asynchronous Processing Loop (Independent)
    
    activate Worker
    Worker->>Queue: Shift next notification
    Note over Worker: Generate random delay<br/>(setTimeout 500ms - 1000ms)
    
    alt Delivery Success (90% chance)
        Worker->>DB: Update status to 'completed'
    else Delivery Failure (10% chance)
        Worker->>DB: Update status to 'failed', increment retry_count
    end
    deactivate Worker
```
