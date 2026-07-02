const express = require('express');
const router = express.Router();
const eventController = require('../controllers/eventController');

// Define post events endpoint
router.post('/events', eventController.createEvent);

module.exports = router;
