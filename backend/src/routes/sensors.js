const express = require('express');
const router = express.Router();
const {
  getSensors, getSensor, getSensorReadings,
  getSensorAlerts, getSensorStats, updateThreshold,
} = require('../controllers/sensorController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);
router.get('/stats', getSensorStats);
router.get('/readings', getSensorReadings);
router.get('/alerts', getSensorAlerts);
router.get('/', getSensors);
router.get('/:id', getSensor);
router.put('/:id/threshold', authorize('admin'), updateThreshold);

module.exports = router;
