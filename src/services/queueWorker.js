const notificationService = require('./notificationService');

// In-memory queue using a JavaScript array
const queue = [];
let isProcessing = false;

/**
 * Pushes a notification into the in-memory queue and triggers processing
 * @param {object} notification - Notification object containing notification_id, recipient, channel, and event_id
 */
function enqueue(notification) {
  // Use exactly variables/keys specified or needed
  queue.push(notification);
  console.log(`[Queue] Enqueued notification_id ${notification.notification_id}. Current queue size: ${queue.length}`);
  
  // Trigger processing asynchronously without blocking
  processQueue();
}

/**
 * Background worker processing loop
 */
function processQueue() {
  // If already processing or queue is empty, do nothing
  if (isProcessing || queue.length === 0) {
    return;
  }

  isProcessing = true;
  const notification = queue.shift();

  // Generate random delay between 500ms and 1000ms
  const delay = Math.floor(Math.random() * (1000 - 500 + 1)) + 500;

  // Process after the random delay
  setTimeout(async () => {
    const { notification_id, recipient, channel } = notification;
    console.log(`[Worker] Processing notification_id ${notification_id} to ${recipient} via ${channel} after ${delay}ms delay`);

    try {
      // Simulate 10% failure rate (success probability 90%)
      const isSuccess = Math.random() >= 0.1;
      
      if (isSuccess) {
        console.log(`[Worker] Successfully sent notification_id ${notification_id}`);
        // update status to completed
        notificationService.updateNotificationStatus(notification_id, 'completed');
      } else {
        console.warn(`[Worker] Failed sending notification_id ${notification_id} (simulated error)`);
        // update status to failed and increment retry_count
        notificationService.updateNotificationStatusAndIncrementRetry(notification_id, 'failed');
      }
    } catch (error) {
      console.error(`[Worker] Database error updating status for notification_id ${notification_id}:`, error);
    } finally {
      isProcessing = false;
      // Check the queue for more items
      processQueue();
    }
  }, delay);
}

/**
 * Initializes the worker by fetching and enqueuing any pending notifications in the DB.
 * This recovers the queue state after a system restart.
 */
function initializeWorker() {
  console.log('[Worker] Initializing background worker...');
  try {
    const pendingNotifications = notificationService.getPendingNotifications();
    if (pendingNotifications.length > 0) {
      console.log(`[Worker] Resuming ${pendingNotifications.length} pending notifications from the database`);
      for (const notification of pendingNotifications) {
        queue.push(notification);
      }
      processQueue();
    } else {
      console.log('[Worker] No pending notifications to resume.');
    }
  } catch (error) {
    console.error('[Worker] Failed to load pending notifications on startup:', error);
  }
}

module.exports = {
  enqueue,
  initializeWorker,
  queue
};
