const db = require('../db/database');

/**
 * Service to manage event database operations
 */
const eventService = {
  /**
   * Saves a business event in the database
   * @param {string} event_type - Type of the event (e.g. 'order_placed')
   * @param {object} data - Event payload data
   * @returns {number} tracking_id - The ID of the inserted event
   */
  createEvent(event_type, data) {
    const payload = JSON.stringify(data || {});
    
    const stmt = db.prepare(`
      INSERT INTO events (event_type, payload)
      VALUES (?, ?)
    `);
    
    const result = stmt.run(event_type, payload);
    const tracking_id = result.lastInsertRowid;
    
    return tracking_id;
  },

  /**
   * Retrieves an event by ID
   * @param {number} tracking_id - The ID of the event
   * @returns {object|null} The event record
   */
  getEventById(tracking_id) {
    const stmt = db.prepare(`
      SELECT id as tracking_id, event_type, payload, created_at
      FROM events
      WHERE id = ?
    `);
    const row = stmt.get(tracking_id);
    if (row && row.payload) {
      row.data = JSON.parse(row.payload);
    }
    return row || null;
  }
};

module.exports = eventService;
