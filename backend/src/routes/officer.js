const express = require('express');
const router = express.Router();
const {
  getOfficerComplaints, updateStatus, uploadEvidence,
  getOfficerAlerts, getOfficerStats,
} = require('../controllers/officerController');
const { protect, authorize } = require('../middleware/auth');
const upload = require('../middleware/upload');

router.use(protect, authorize('officer'));

router.get('/complaints', getOfficerComplaints);
router.put('/complaints/:id/status', updateStatus);
router.post('/complaints/:id/evidence', upload.array('photos', 5), uploadEvidence);
router.get('/alerts', getOfficerAlerts);
router.get('/stats', getOfficerStats);

module.exports = router;
