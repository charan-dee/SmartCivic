const express = require('express');
const router = express.Router();
const axios = require('axios');
const { protect, authorize } = require('../middleware/auth');
const logger = require('../utils/logger');

const AI_URL = process.env.AI_SERVICE_URL || 'http://localhost:8000';

router.post('/anomaly', protect, async (req, res, next) => {
  try {
    const response = await axios.post(`${AI_URL}/api/anomaly`, req.body, { timeout: 10000 });
    res.json(response.data);
  } catch (error) {
    logger.error(`AI anomaly proxy error: ${error.message}`);
    res.status(503).json({ success: false, message: 'AI service unavailable', anomaly: false });
  }
});

router.post('/priority', protect, async (req, res, next) => {
  try {
    const response = await axios.post(`${AI_URL}/api/priority`, req.body, { timeout: 10000 });
    res.json(response.data);
  } catch (error) {
    logger.error(`AI priority proxy error: ${error.message}`);
    res.status(503).json({ success: false, message: 'AI service unavailable' });
  }
});

router.post('/duplicate', protect, async (req, res, next) => {
  try {
    const response = await axios.post(`${AI_URL}/api/duplicate`, req.body, { timeout: 10000 });
    res.json(response.data);
  } catch (error) {
    logger.error(`AI duplicate proxy error: ${error.message}`);
    res.status(503).json({ success: false, message: 'AI service unavailable', isDuplicate: false });
  }
});

router.get('/recommendations', protect, authorize('admin'), async (req, res, next) => {
  try {
    const response = await axios.get(`${AI_URL}/api/recommendations`, { timeout: 5000 });
    res.json(response.data);
  } catch (error) {
    logger.warn(`AI recommendations unavailable: ${error.message}`);
    res.json({ success: false, message: 'AI service unavailable', recommendations: [] });
  }
});

module.exports = router;
