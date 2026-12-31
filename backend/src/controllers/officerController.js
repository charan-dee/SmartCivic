const Complaint = require('../models/Complaint');
const SensorAlert = require('../models/SensorAlert');
const SensorReading = require('../models/SensorReading');
const AuditLog = require('../models/AuditLog');
const logger = require('../utils/logger');

// @desc    Get officer's assigned complaints
// @route   GET /api/officer/complaints
// @access  Officer
const getOfficerComplaints = async (req, res, next) => {
  try {
    const { status, priority, category } = req.query;
    const query = { assignedOfficerId: req.user._id };

    if (status) query.status = status;
    if (priority) query.priority = priority;
    if (category) query.category = category;

    const complaints = await Complaint.find(query)
      .populate('citizenId', 'name email phone')
      .sort({ priority: -1, createdAt: -1 });

    res.json({ success: true, complaints });
  } catch (error) {
    next(error);
  }
};

// @desc    Update complaint status
// @route   PUT /api/officer/complaints/:id/status
// @access  Officer
const updateStatus = async (req, res, next) => {
  try {
    const { status, resolutionNotes } = req.body;
    const validStatuses = ['ASSIGNED', 'IN_PROGRESS', 'RESOLVED'];

    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status for officer' });
    }

    const complaint = await Complaint.findOne({
      _id: req.params.id,
      assignedOfficerId: req.user._id,
    });

    if (!complaint) {
      return res.status(404).json({ success: false, message: 'Complaint not found or not assigned to you' });
    }

    complaint.status = status;
    if (resolutionNotes) complaint.resolutionNotes = resolutionNotes;
    if (status === 'RESOLVED') complaint.resolvedAt = new Date();

    await complaint.save();

    const io = req.app.get('io');
    if (io) {
      io.to(`citizen_${complaint.citizenId}`).emit('complaint_updated', {
        complaintId: complaint._id,
        status,
      });
    }

    await AuditLog.create({
      userId: req.user._id,
      action: 'UPDATE_COMPLAINT_STATUS',
      resource: 'complaint',
      resourceId: req.params.id,
      details: { status, resolutionNotes },
    });

    res.json({ success: true, complaint: await complaint.populate('citizenId', 'name email') });
  } catch (error) {
    next(error);
  }
};

// @desc    Upload evidence photos
// @route   POST /api/officer/complaints/:id/evidence
// @access  Officer
const uploadEvidence = async (req, res, next) => {
  try {
    const complaint = await Complaint.findOne({
      _id: req.params.id,
      assignedOfficerId: req.user._id,
    });

    if (!complaint) {
      return res.status(404).json({ success: false, message: 'Complaint not found or not assigned to you' });
    }

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ success: false, message: 'No files uploaded' });
    }

    const resolutionPhotos = req.files.map(f => `/uploads/${f.filename}`);
    complaint.resolutionPhotos.push(...resolutionPhotos);
    await complaint.save();

    res.json({ success: true, complaint });
  } catch (error) {
    next(error);
  }
};

// @desc    Get sensor alerts for officer zone
// @route   GET /api/officer/alerts
// @access  Officer
const getOfficerAlerts = async (req, res, next) => {
  try {
    const query = { acknowledged: false };
    if (req.user.zone) query.zone = req.user.zone;

    const alerts = await SensorAlert.find(query).sort({ createdAt: -1 }).limit(20);
    res.json({ success: true, alerts });
  } catch (error) {
    next(error);
  }
};

// @desc    Get officer workload stats
// @route   GET /api/officer/stats
// @access  Officer
const getOfficerStats = async (req, res, next) => {
  try {
    const officerId = req.user._id;
    const [assigned, inProgress, completed, highPriority] = await Promise.all([
      Complaint.countDocuments({ assignedOfficerId: officerId, status: 'ASSIGNED' }),
      Complaint.countDocuments({ assignedOfficerId: officerId, status: 'IN_PROGRESS' }),
      Complaint.countDocuments({ assignedOfficerId: officerId, status: 'RESOLVED' }),
      Complaint.countDocuments({ assignedOfficerId: officerId, priority: { $in: ['HIGH', 'CRITICAL'] }, status: { $ne: 'RESOLVED' } }),
    ]);

    res.json({ success: true, stats: { assigned, inProgress, completed, highPriority } });
  } catch (error) {
    next(error);
  }
};

module.exports = { getOfficerComplaints, updateStatus, uploadEvidence, getOfficerAlerts, getOfficerStats };
