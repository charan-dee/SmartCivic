const express = require('express');
const router = express.Router();
const {
  getUsers, updateUser, createOfficer,
  assignComplaint, reassignComplaint,
  createAnnouncement, getAnnouncements,
  getAuditLogs, acknowledgeAlert,
} = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect, authorize('admin'));

router.get('/users', getUsers);
router.put('/users/:id', updateUser);
router.post('/officers', createOfficer);
router.post('/complaints/:id/assign', assignComplaint);
router.post('/complaints/:id/reassign', reassignComplaint);
router.get('/announcements', getAnnouncements);
router.post('/announcements', createAnnouncement);
router.get('/audit-logs', getAuditLogs);
router.put('/alerts/:id/acknowledge', acknowledgeAlert);

module.exports = router;
