const express = require('express');
const router = express.Router();
const { getOverview, getCitizenStats, getComplaintAnalytics, getSensorAnalytics } = require('../controllers/analyticsController');
const { protect, authorize } = require('../middleware/auth');

router.get('/overview', protect, authorize('admin'), getOverview);
router.get('/citizen', protect, authorize('citizen'), getCitizenStats);
router.get('/complaints', protect, authorize('admin'), getComplaintAnalytics);
router.get('/sensors', protect, authorize('admin'), getSensorAnalytics);

module.exports = router;
