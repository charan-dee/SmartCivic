const express = require('express');
const router = express.Router();
const {
  createComplaint, getComplaints, getComplaint, updateComplaint,
  submitFeedback, getNearbyComplaints, getHeatmapData,
} = require('../controllers/complaintController');
const { protect, authorize } = require('../middleware/auth');
const upload = require('../middleware/upload');

router.get('/nearby', protect, getNearbyComplaints);
router.get('/heatmap', protect, authorize('admin'), getHeatmapData);
router.post('/', protect, authorize('citizen'), upload.array('photos', 5), createComplaint);
router.get('/', protect, getComplaints);
router.get('/:id', protect, getComplaint);
router.put('/:id', protect, updateComplaint);
router.post('/:id/feedback', protect, authorize('citizen'), submitFeedback);

module.exports = router;
