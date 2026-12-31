const Complaint = require('../models/Complaint');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');
const aiService = require('../services/aiService');
const logger = require('../utils/logger');
const path = require('path');

// Helper: determine zone from coordinates
const getZoneFromCoords = (lat, lng) => {
  if (lat > 12.98) return 'Zone A';
  if (lat > 12.96) return 'Zone B';
  if (lat > 12.94) return 'Zone C';
  if (lat > 12.92) return 'Zone D';
  return 'Zone E';
};

// @desc    Create complaint
// @route   POST /api/complaints
// @access  Citizen
const createComplaint = async (req, res, next) => {
  try {
    const { title, description, category, latitude, longitude, location, priority } = req.body;

    if (!title || !description || !category || !latitude || !longitude) {
      return res.status(400).json({ success: false, message: 'Missing required fields' });
    }

    const photos = req.files ? req.files.map(f => `/uploads/${f.filename}`) : [];
    const zone = getZoneFromCoords(parseFloat(latitude), parseFloat(longitude));

    const complaint = await Complaint.create({
      citizenId: req.user._id,
      title,
      description,
      category,
      latitude: parseFloat(latitude),
      longitude: parseFloat(longitude),
      location: location || '',
      zone,
      photos,
      priority: priority || 'MEDIUM',
      complaintId: `SC-${Date.now()}`,
    });

    // Call AI priority scoring asynchronously
    aiService.scorePriority(complaint).then(async (result) => {
      if (result) {
        await Complaint.findByIdAndUpdate(complaint._id, {
          priority: result.priority,
          priorityReason: result.reason,
          aiPriorityScore: result.score,
        });

        // Check for duplicates
        const dupResult = await aiService.checkDuplicate(complaint);
        if (dupResult && dupResult.isDuplicate) {
          await Complaint.findByIdAndUpdate(complaint._id, {
            isDuplicate: true,
            duplicateOf: dupResult.originalId,
          });
        }
      }
    }).catch(err => logger.error(`AI priority scoring failed: ${err.message}`));

    await AuditLog.create({
      userId: req.user._id,
      action: 'CREATE_COMPLAINT',
      resource: 'complaint',
      resourceId: complaint._id.toString(),
      details: { title, category, zone },
    });

    const io = req.app.get('io');
    if (io) io.to('admin').emit('new_complaint', { complaint: await complaint.populate('citizenId', 'name email') });

    res.status(201).json({ success: true, complaint });
  } catch (error) {
    next(error);
  }
};

// @desc    Get complaints (with filters)
// @route   GET /api/complaints
// @access  Private
const getComplaints = async (req, res, next) => {
  try {
    const { status, category, zone, priority, startDate, endDate, page = 1, limit = 20 } = req.query;
    const query = {};

    // Role-based filtering
    if (req.user.role === 'citizen') {
      query.citizenId = req.user._id;
    } else if (req.user.role === 'officer') {
      query.assignedOfficerId = req.user._id;
    }

    if (status) query.status = status;
    if (category) query.category = category;
    if (zone) query.zone = zone;
    if (priority) query.priority = priority;
    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) query.createdAt.$lte = new Date(endDate);
    }

    const total = await Complaint.countDocuments(query);
    const complaints = await Complaint.find(query)
      .populate('citizenId', 'name email phone')
      .populate('assignedOfficerId', 'name email')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));

    res.json({
      success: true,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / limit),
      complaints,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single complaint
// @route   GET /api/complaints/:id
// @access  Private
const getComplaint = async (req, res, next) => {
  try {
    const complaint = await Complaint.findById(req.params.id)
      .populate('citizenId', 'name email phone')
      .populate('assignedOfficerId', 'name email phone')
      .populate('duplicateOf', 'complaintId title');

    if (!complaint) {
      return res.status(404).json({ success: false, message: 'Complaint not found' });
    }

    // Authorization check
    if (req.user.role === 'citizen' && complaint.citizenId._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }
    if (req.user.role === 'officer' && complaint.assignedOfficerId?._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    res.json({ success: true, complaint });
  } catch (error) {
    next(error);
  }
};

// @desc    Update complaint
// @route   PUT /api/complaints/:id
// @access  Private
const updateComplaint = async (req, res, next) => {
  try {
    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) {
      return res.status(404).json({ success: false, message: 'Complaint not found' });
    }

    // Citizen can only update their own pending complaints
    if (req.user.role === 'citizen') {
      if (complaint.citizenId.toString() !== req.user._id.toString()) {
        return res.status(403).json({ success: false, message: 'Access denied' });
      }
      if (complaint.status !== 'SUBMITTED') {
        return res.status(400).json({ success: false, message: 'Cannot edit a complaint already in processing' });
      }
    }

    const updated = await Complaint.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true })
      .populate('citizenId', 'name email')
      .populate('assignedOfficerId', 'name email');

    res.json({ success: true, complaint: updated });
  } catch (error) {
    next(error);
  }
};

// @desc    Submit feedback for resolved complaint
// @route   POST /api/complaints/:id/feedback
// @access  Citizen
const submitFeedback = async (req, res, next) => {
  try {
    const { rating, comment } = req.body;
    const complaint = await Complaint.findById(req.params.id);

    if (!complaint) {
      return res.status(404).json({ success: false, message: 'Complaint not found' });
    }

    if (complaint.citizenId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    if (complaint.status !== 'RESOLVED') {
      return res.status(400).json({ success: false, message: 'Can only rate resolved complaints' });
    }

    complaint.feedback = { rating, comment, submittedAt: new Date() };
    await complaint.save();

    res.json({ success: true, message: 'Feedback submitted', complaint });
  } catch (error) {
    next(error);
  }
};

// @desc    Get nearby complaints
// @route   GET /api/complaints/nearby
// @access  Private
const getNearbyComplaints = async (req, res, next) => {
  try {
    const { lat, lng, radius = 5 } = req.query;
    if (!lat || !lng) {
      return res.status(400).json({ success: false, message: 'lat and lng required' });
    }

    const latF = parseFloat(lat);
    const lngF = parseFloat(lng);
    const latDelta = parseFloat(radius) / 111;
    const lngDelta = parseFloat(radius) / (111 * Math.cos(latF * Math.PI / 180));

    const complaints = await Complaint.find({
      latitude: { $gte: latF - latDelta, $lte: latF + latDelta },
      longitude: { $gte: lngF - lngDelta, $lte: lngF + lngDelta },
      status: { $nin: ['RESOLVED', 'REJECTED'] },
    }).select('complaintId title category status priority latitude longitude zone createdAt');

    res.json({ success: true, complaints });
  } catch (error) {
    next(error);
  }
};

// @desc    Get heatmap data
// @route   GET /api/complaints/heatmap
// @access  Admin
const getHeatmapData = async (req, res, next) => {
  try {
    const { category, zone, status, priority, startDate, endDate } = req.query;
    const query = {};

    if (category) query.category = category;
    if (zone) query.zone = zone;
    if (status) query.status = status;
    if (priority) query.priority = priority;
    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) query.createdAt.$lte = new Date(endDate);
    }

    const points = await Complaint.find(query).select('latitude longitude');
    const heatmapData = points.map(p => [p.latitude, p.longitude, 1]);

    res.json({ success: true, heatmapData, total: points.length });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createComplaint,
  getComplaints,
  getComplaint,
  updateComplaint,
  submitFeedback,
  getNearbyComplaints,
  getHeatmapData,
};
