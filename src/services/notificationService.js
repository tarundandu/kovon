const db = require('../db/database');

/**
 * Service to manage notification database operations
 */
const notificationService = {
  /**
   * Creates a notification record in the database
   * @param {number} event_id - Reference to the corresponding event ID
   * @param {string} recipient - Recipient identifier (e.g. email)
   * @param {string} channel - Channel to use (default: 'email')
   * @param {string} status - Initial status (default: 'pending')
   * @returns {number} notification_id - The ID of the inserted notification
   */
  createNotification(event_id, recipient, channel = 'email', status = 'pending') {
    const stmt = db.prepare(`
      INSERT INTO notifications (event_id, recipient, channel, status)
      VALUES (?, ?, ?, ?)
    `);
    
    const result = stmt.run(event_id, recipient, channel, status);
    const notification_id = result.lastInsertRowid;
    
    return notification_id;
  },

  /**
   * Updates status of a notification
   * @param {number} notification_id - ID of the notification
   * @param {string} status - New status ('completed', 'failed', 'pending')
   * @returns {boolean} Whether the update succeeded
   */
  updateNotificationStatus(notification_id, status) {
    const stmt = db.prepare(`
      UPDATE notifications
      SET status = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `);
    
    const result = stmt.run(status, notification_id);
    return result.changes > 0;
  },

  /**
   * Updates status of a failed notification and increments retry_count
   * @param {number} notification_id - ID of the notification
   * @param {string} status - New status ('failed')
   * @returns {boolean} Whether the update succeeded
   */
  updateNotificationStatusAndIncrementRetry(notification_id, status) {
    const stmt = db.prepare(`
      UPDATE notifications
      SET status = ?, retry_count = retry_count + 1, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `);
    
    const result = stmt.run(status, notification_id);
    return result.changes > 0;
  },

  /**
   * Retrieves a notification by its ID
   * @param {number} notification_id - ID of the notification
   * @returns {object|null} Notification record
   */
  getNotificationById(notification_id) {
    const stmt = db.prepare(`
      SELECT id as notification_id, event_id, recipient, channel, status, retry_count, created_at, updated_at
      FROM notifications
      WHERE id = ?
    `);
    
    return stmt.get(notification_id) || null;
  },

  /**
   * Fetches all notifications with status 'pending' to load on startup
   * @returns {Array<object>} List of pending notifications
   */
  getPendingNotifications() {
    const stmt = db.prepare(`
      SELECT id as notification_id, event_id, recipient, channel, status, retry_count
      FROM notifications
      WHERE status = 'pending'
      ORDER BY created_at ASC
    `);
    
    return stmt.all();
  }
};

module.exports = notificationService;
