const eventService = require('../services/eventService');
const notificationService = require('../services/notificationService');
const queueWorker = require('../services/queueWorker');
const db = require('../db/database');

/**
 * Controller to handle incoming business events
 */
const eventController = {
  /**
   * POST /api/v1/events
   * Validates client request, stores event/notification, starts background processing, and returns 202.
   */
  async createEvent(req, res) {
    try {
      // Validate request body keys
      const { event_type, recipient, data } = req.body;

      if (!event_type || !recipient) {
        return res.status(400).json({
          error: 'event_type and recipient are required'
        });
      }

      // Execute database operations in a transaction for atomicity
      const insertTransaction = db.transaction((type, target, payload) => {
        // Create event
        const tracking_id = eventService.createEvent(type, payload);
        
        // Create corresponding notification
        const channel = 'email'; // Default channel is email
        const status = 'pending';
        
        const notification_id = notificationService.createNotification(
          tracking_id,
          target,
          channel,
          status
        );

        return { tracking_id, notification_id, channel, status };
      });

      // Execute transaction
      const { tracking_id, notification_id, channel, status } = insertTransaction(
        event_type,
        recipient,
        data
      );

      // Push to in-memory queue for background processing (Non-blocking)
      queueWorker.enqueue({
        notification_id,
        event_id: tracking_id,
        recipient,
        channel,
        status
      });

      // Send 202 Accepted response immediately
      return res.status(202).json({
        message: 'Event accepted for processing',
        tracking_id,
        notification_id,
        status
      });

    } catch (error) {
      console.error('Error handling event POST request:', error);
      return res.status(500).json({
        error: 'Internal server error'
      });
    }
  }
};

module.exports = eventController;
