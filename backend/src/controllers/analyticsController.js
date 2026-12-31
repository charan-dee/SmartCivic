const Complaint = require('../models/Complaint');
const Sensor = require('../models/Sensor');
const SensorReading = require('../models/SensorReading');
const SensorAlert = require('../models/SensorAlert');
const User = require('../models/User');

// @desc    Overview analytics
// @route   GET /api/analytics/overview
// @access  Admin
const getOverview = async (req, res, next) => {
  try {
    const [
      totalComplaints, submitted, assigned, inProgress, resolved, rejected, critical,
      totalUsers, totalCitizens, totalOfficers,
      activeSensors, sensorAlerts,
      recentComplaints, recentAlerts,
    ] = await Promise.all([
      Complaint.countDocuments(),
      Complaint.countDocuments({ status: 'SUBMITTED' }),
      Complaint.countDocuments({ status: 'ASSIGNED' }),
      Complaint.countDocuments({ status: 'IN_PROGRESS' }),
      Complaint.countDocuments({ status: 'RESOLVED' }),
      Complaint.countDocuments({ status: 'REJECTED' }),
      Complaint.countDocuments({ priority: 'CRITICAL', status: { $nin: ['RESOLVED', 'REJECTED'] } }),
      User.countDocuments(),
      User.countDocuments({ role: 'citizen' }),
      User.countDocuments({ role: 'officer' }),
      Sensor.countDocuments({ status: { $in: ['ONLINE', 'WARNING', 'CRITICAL'] } }),
      SensorAlert.countDocuments({ acknowledged: false }),
      Complaint.find().sort({ createdAt: -1 }).limit(5).populate('citizenId', 'name').populate('assignedOfficerId', 'name'),
      SensorAlert.find({ acknowledged: false }).sort({ createdAt: -1 }).limit(5),
    ]);

    // Resolution rate
    const resolutionRate = totalComplaints > 0 ? Math.round((resolved / totalComplaints) * 100) : 0;

    // Avg response time (submitted → assigned)
    const avgResponseTimePipeline = await Complaint.aggregate([
      { $match: { assignedAt: { $ne: null } } },
      { $project: { diff: { $subtract: ['$assignedAt', '$createdAt'] } } },
      { $group: { _id: null, avg: { $avg: '$diff' } } },
    ]);
    const avgResponseTime = avgResponseTimePipeline.length > 0
      ? Math.round(avgResponseTimePipeline[0].avg / (1000 * 60 * 60)) // hours
      : 0;

    // Avg resolution time
    const avgResolutionTimePipeline = await Complaint.aggregate([
      { $match: { resolvedAt: { $ne: null } } },
      { $project: { diff: { $subtract: ['$resolvedAt', '$createdAt'] } } },
      { $group: { _id: null, avg: { $avg: '$diff' } } },
    ]);
    const avgResolutionTime = avgResolutionTimePipeline.length > 0
      ? Math.round(avgResolutionTimePipeline[0].avg / (1000 * 60 * 60))
      : 0;

    // Complaints by category
    const byCategory = await Complaint.aggregate([
      { $group: { _id: '$category', count: { $sum: 1 } } },
    ]);

    // Complaints by zone
    const byZone = await Complaint.aggregate([
      { $group: { _id: '$zone', count: { $sum: 1 } } },
    ]);

    // Complaints by status
    const byStatus = await Complaint.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);

    // Infrastructure Health Score (0-100)
    const sensorTotal = await Sensor.countDocuments();
    const criticalSensors = await Sensor.countDocuments({ status: 'CRITICAL' });
    const offlineSensors = await Sensor.countDocuments({ status: 'OFFLINE' });
    const warningSensors = await Sensor.countDocuments({ status: 'WARNING' });
    const unresolvedCritical = await Complaint.countDocuments({ priority: 'CRITICAL', status: { $nin: ['RESOLVED', 'REJECTED'] } });
    const unresolvedHigh = await Complaint.countDocuments({ priority: 'HIGH', status: { $nin: ['RESOLVED', 'REJECTED'] } });
    const unackAlerts = await SensorAlert.countDocuments({ acknowledged: false, severity: 'CRITICAL' });

    let healthScore = 100;
    if (sensorTotal > 0) {
      healthScore -= (criticalSensors / sensorTotal) * 30;
      healthScore -= (offlineSensors / sensorTotal) * 20;
      healthScore -= (warningSensors / sensorTotal) * 10;
    }
    healthScore -= Math.min(unresolvedCritical * 3, 20);
    healthScore -= Math.min(unresolvedHigh * 1, 10);
    healthScore -= Math.min(unackAlerts * 2, 10);
    healthScore = Math.max(0, Math.round(healthScore));

    res.json({
      success: true,
      overview: {
        totalComplaints, submitted, assigned, inProgress, resolved, rejected, critical,
        totalUsers, totalCitizens, totalOfficers,
        activeSensors, sensorAlerts,
        resolutionRate,
        avgResponseTime,
        avgResolutionTime,
        healthScore,
        byCategory,
        byZone,
        byStatus,
        recentComplaints,
        recentAlerts,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Citizen dashboard stats
// @route   GET /api/analytics/citizen
// @access  Citizen
const getCitizenStats = async (req, res, next) => {
  try {
    const citizenId = req.user._id;
    const [total, submitted, inProgress, resolved, active] = await Promise.all([
      Complaint.countDocuments({ citizenId }),
      Complaint.countDocuments({ citizenId, status: 'SUBMITTED' }),
      Complaint.countDocuments({ citizenId, status: 'IN_PROGRESS' }),
      Complaint.countDocuments({ citizenId, status: 'RESOLVED' }),
      Complaint.countDocuments({ citizenId, status: { $in: ['SUBMITTED', 'ASSIGNED', 'IN_PROGRESS'] } }),
    ]);

    const recent = await Complaint.find({ citizenId })
      .sort({ createdAt: -1 })
      .limit(5)
      .populate('assignedOfficerId', 'name');

    res.json({ success: true, stats: { total, submitted, inProgress, resolved, active }, recent });
  } catch (error) {
    next(error);
  }
};

// @desc    Time series complaints analytics
// @route   GET /api/analytics/complaints
// @access  Admin
const getComplaintAnalytics = async (req, res, next) => {
  try {
    const { days = 30 } = req.query;
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(days));

    const timeSeries = await Complaint.aggregate([
      { $match: { createdAt: { $gte: startDate } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    const byPriority = await Complaint.aggregate([
      { $group: { _id: '$priority', count: { $sum: 1 } } },
    ]);

    res.json({ success: true, timeSeries, byPriority });
  } catch (error) {
    next(error);
  }
};

// @desc    Sensor analytics
// @route   GET /api/analytics/sensors
// @access  Admin
const getSensorAnalytics = async (req, res, next) => {
  try {
    const { sensorId, hours = 24 } = req.query;
    const startDate = new Date();
    startDate.setHours(startDate.getHours() - parseInt(hours));

    const query = { timestamp: { $gte: startDate } };
    if (sensorId) query.sensorId = sensorId;

    const readings = await SensorReading.find(query).sort({ timestamp: 1 }).limit(200);
    const alertCounts = await SensorAlert.aggregate([
      { $group: { _id: '$severity', count: { $sum: 1 } } },
    ]);

    res.json({ success: true, readings, alertCounts });
  } catch (error) {
    next(error);
  }
};

module.exports = { getOverview, getCitizenStats, getComplaintAnalytics, getSensorAnalytics };
