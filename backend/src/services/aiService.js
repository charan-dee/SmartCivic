const axios = require('axios');
const logger = require('../utils/logger');

const AI_URL = process.env.AI_SERVICE_URL || 'http://localhost:8000';

const aiClient = axios.create({
  baseURL: AI_URL,
  timeout: 10000,
});

// Score complaint priority using AI service
const scorePriority = async (complaint) => {
  try {
    const response = await aiClient.post('/api/priority', {
      complaint_id: complaint._id.toString(),
      title: complaint.title,
      description: complaint.description,
      category: complaint.category,
      zone: complaint.zone,
      latitude: complaint.latitude,
      longitude: complaint.longitude,
    });
    return response.data;
  } catch (error) {
    logger.error(`AI priority scoring failed: ${error.message}`);
    return null;
  }
};

// Detect anomaly in sensor reading
const detectAnomaly = async (sensorData) => {
  try {
    const response = await aiClient.post('/api/anomaly', sensorData);
    return response.data;
  } catch (error) {
    logger.error(`AI anomaly detection failed: ${error.message}`);
    return null;
  }
};

// Check if complaint is a duplicate
const checkDuplicate = async (complaint) => {
  try {
    const response = await aiClient.post('/api/duplicate', {
      complaint_id: complaint._id.toString(),
      title: complaint.title,
      description: complaint.description,
      category: complaint.category,
      latitude: complaint.latitude,
      longitude: complaint.longitude,
    });
    return response.data;
  } catch (error) {
    logger.error(`AI duplicate detection failed: ${error.message}`);
    return null;
  }
};

// Get predictive maintenance recommendations
const getRecommendations = async () => {
  try {
    const response = await aiClient.get('/api/recommendations');
    return response.data;
  } catch (error) {
    logger.error(`AI recommendations failed: ${error.message}`);
    return { recommendations: [] };
  }
};

module.exports = { scorePriority, detectAnomaly, checkDuplicate, getRecommendations };
