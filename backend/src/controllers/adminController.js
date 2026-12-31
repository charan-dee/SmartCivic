const User = require('../models/User');
const Complaint = require('../models/Complaint');
const AuditLog = require('../models/AuditLog');
const Announcement = require('../models/Announcement');
const SensorAlert = require('../models/SensorAlert');
const logger = require('../utils/logger');

// @desc    Get all users
// @route   GET /api/admin/users
// @access  Admin
const getUsers = async (req, res, next) => {
  try {
    const { role, active, search, page = 1, limit = 20 } = req.query;
    const query = {};
    if (role) query.role = role;
    if (active !== undefined) query.active = active === 'true';
    if (search) query.$or = [
      { name: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
    ];

    const total = await User.countDocuments(query);
    const users = await User.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));

    res.json({ success: true, total, users });
  } catch (error) {
    next(error);
  }
};

// @desc    Update user (activate/deactivate/change role)
// @route   PUT /api/admin/users/:id
// @access  Admin
const updateUser = async (req, res, next) => {
  try {
    const { active, role, zone, name, phone } = req.body;
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { active, role, zone, name, phone },
      { new: true, runValidators: true }
    );

    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    await AuditLog.create({
      userId: req.user._id,
      action: 'UPDATE_USER',
      resource: 'user',
      resourceId: req.params.id,
      details: req.body,
    });

    res.json({ success: true, user });
  } catch (error) {
    next(error);
  }
};

// @desc    Create officer account
// @route   POST /api/admin/officers
// @access  Admin
const createOfficer = async (req, res, next) => {
  try {
    const { name, email, password, phone, zone } = req.body;

    const existing = await User.findOne({ email });
    if (existing) return res.status(400).json({ success: false, message: 'Email already exists' });

    const officer = await User.create({
      name, email,
      passwordHash: password || 'Officer@123',
      role: 'officer',
      phone: phone || '',
      zone: zone || 'Zone A',
    });

    res.status(201).json({ success: true, user: officer });
  } catch (error) {
    next(error);
  }
};

// @desc    Assign complaint to officer
// @route   POST /api/admin/complaints/:id/assign
// @access  Admin
const assignComplaint = async (req, res, next) => {
  try {
    const { officerId } = req.body;
    const officer = await User.findById(officerId);
    if (!officer || officer.role !== 'officer') {
      return res.status(400).json({ success: false, message: 'Invalid officer' });
    }

    const complaint = await Complaint.findByIdAndUpdate(
      req.params.id,
      {
        assignedOfficerId: officerId,
        status: 'ASSIGNED',
        assignedAt: new Date(),
      },
      { new: true }
    ).populate('citizenId', 'name email').populate('assignedOfficerId', 'name email');

    if (!complaint) return res.status(404).json({ success: false, message: 'Complaint not found' });

    const io = req.app.get('io');
    if (io) {
      io.to(`officer_${officerId}`).emit('complaint_assigned', { complaint });
    }

    await AuditLog.create({
      userId: req.user._id,
      action: 'ASSIGN_COMPLAINT',
      resource: 'complaint',
      resourceId: req.params.id,
      details: { officerId, officerName: officer.name },
    });

    res.json({ success: true, complaint });
  } catch (error) {
    next(error);
  }
};

// @desc    Reassign complaint
// @route   POST /api/admin/complaints/:id/reassign
// @access  Admin
const reassignComplaint = async (req, res, next) => {
  try {
    const { officerId } = req.body;
    const officer = await User.findById(officerId);
    if (!officer || officer.role !== 'officer') {
      return res.status(400).json({ success: false, message: 'Invalid officer' });
    }

    const complaint = await Complaint.findByIdAndUpdate(
      req.params.id,
      { assignedOfficerId: officerId, assignedAt: new Date() },
      { new: true }
    ).populate('citizenId', 'name email').populate('assignedOfficerId', 'name email');

    if (!complaint) return res.status(404).json({ success: false, message: 'Complaint not found' });

    res.json({ success: true, complaint });
  } catch (error) {
    next(error);
  }
};

// @desc    Create announcement
// @route   POST /api/admin/announcements
// @access  Admin
const createAnnouncement = async (req, res, next) => {
  try {
    const { title, content, type, zones, expiresAt } = req.body;
    const announcement = await Announcement.create({
      title, content, type, zones: zones || [], expiresAt,
      createdBy: req.user._id,
    });

    const io = req.app.get('io');
    if (io) io.emit('announcement', { announcement });

    res.status(201).json({ success: true, announcement });
  } catch (error) {
    next(error);
  }
};

// @desc    Get announcements
// @route   GET /api/admin/announcements
// @access  Private
const getAnnouncements = async (req, res, next) => {
  try {
    const announcements = await Announcement.find({ active: true })
      .populate('createdBy', 'name')
      .sort({ createdAt: -1 })
      .limit(20);
    res.json({ success: true, announcements });
  } catch (error) {
    next(error);
  }
};

// @desc    Get audit logs
// @route   GET /api/admin/audit-logs
// @access  Admin
const getAuditLogs = async (req, res, next) => {
  try {
    const logs = await AuditLog.find()
      .populate('userId', 'name email role')
      .sort({ createdAt: -1 })
      .limit(100);
    res.json({ success: true, logs });
  } catch (error) {
    next(error);
  }
};

// @desc    Acknowledge sensor alert
// @route   PUT /api/admin/alerts/:id/acknowledge
// @access  Admin
const acknowledgeAlert = async (req, res, next) => {
  try {
    const alert = await SensorAlert.findByIdAndUpdate(
      req.params.id,
      { acknowledged: true, acknowledgedBy: req.user._id, acknowledgedAt: new Date() },
      { new: true }
    );
    if (!alert) return res.status(404).json({ success: false, message: 'Alert not found' });
    res.json({ success: true, alert });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getUsers, updateUser, createOfficer,
  assignComplaint, reassignComplaint,
  createAnnouncement, getAnnouncements,
  getAuditLogs, acknowledgeAlert,
};
