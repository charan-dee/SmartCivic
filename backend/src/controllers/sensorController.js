const Sensor = require('../models/Sensor');
const SensorReading = require('../models/SensorReading');
const SensorAlert = require('../models/SensorAlert');

// @desc    Get all sensors
// @route   GET /api/sensors
// @access  Private (admin/officer)
const getSensors = async (req, res, next) => {
  try {
    const { zone, type, status } = req.query;
    const query = {};
    if (zone) query.zone = zone;
    if (type) query.type = type;
    if (status) query.status = status;

    const sensors = await Sensor.find(query).sort({ zone: 1, sensorId: 1 });
    res.json({ success: true, sensors });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single sensor
// @route   GET /api/sensors/:id
// @access  Private
const getSensor = async (req, res, next) => {
  try {
    const sensor = await Sensor.findOne({ sensorId: req.params.id });
    if (!sensor) return res.status(404).json({ success: false, message: 'Sensor not found' });
    res.json({ success: true, sensor });
  } catch (error) {
    next(error);
  }
};

// @desc    Get sensor readings
// @route   GET /api/sensors/readings
// @access  Private
const getSensorReadings = async (req, res, next) => {
  try {
    const { sensorId, type, limit = 50 } = req.query;
    const query = {};
    if (sensorId) query.sensorId = sensorId;
    if (type) query.sensorType = type;

    const readings = await SensorReading.find(query)
      .sort({ timestamp: -1 })
      .limit(parseInt(limit));

    res.json({ success: true, readings });
  } catch (error) {
    next(error);
  }
};

// @desc    Get sensor alerts
// @route   GET /api/sensors/alerts
// @access  Private
const getSensorAlerts = async (req, res, next) => {
  try {
    const { acknowledged, severity, zone, limit = 50 } = req.query;
    const query = {};
    if (acknowledged !== undefined) query.acknowledged = acknowledged === 'true';
    if (severity) query.severity = severity;
    if (zone) query.zone = zone;

    const alerts = await SensorAlert.find(query)
      .sort({ createdAt: -1 })
      .limit(parseInt(limit));

    res.json({ success: true, alerts });
  } catch (error) {
    next(error);
  }
};

// @desc    Get sensor stats summary
// @route   GET /api/sensors/stats
// @access  Private
const getSensorStats = async (req, res, next) => {
  try {
    const [total, online, offline, warning, critical, unacknowledgedAlerts] = await Promise.all([
      Sensor.countDocuments(),
      Sensor.countDocuments({ status: 'ONLINE' }),
      Sensor.countDocuments({ status: 'OFFLINE' }),
      Sensor.countDocuments({ status: 'WARNING' }),
      Sensor.countDocuments({ status: 'CRITICAL' }),
      SensorAlert.countDocuments({ acknowledged: false }),
    ]);

    res.json({ success: true, stats: { total, online, offline, warning, critical, unacknowledgedAlerts } });
  } catch (error) {
    next(error);
  }
};

// @desc    Update sensor threshold config
// @route   PUT /api/sensors/:id/threshold
// @access  Admin
const updateThreshold = async (req, res, next) => {
  try {
    const { warning, critical } = req.body;
    const sensor = await Sensor.findOneAndUpdate(
      { sensorId: req.params.id },
      { thresholdConfig: { warning, critical } },
      { new: true }
    );
    if (!sensor) return res.status(404).json({ success: false, message: 'Sensor not found' });
    res.json({ success: true, sensor });
  } catch (error) {
    next(error);
  }
};

module.exports = { getSensors, getSensor, getSensorReadings, getSensorAlerts, getSensorStats, updateThreshold };
