const mongoose = require('mongoose');

const sensorSchema = new mongoose.Schema({
  sensorId: { type: String, required: true, unique: true },
  type: {
    type: String,
    enum: ['STREET_LIGHT', 'WASTE_BIN', 'WATER_PIPE', 'ROAD_CONDITION'],
    required: true,
  },
  zone: { type: String, required: true },
  latitude: { type: Number, required: true },
  longitude: { type: Number, required: true },
  location: { type: String, default: '' },
  status: { type: String, enum: ['ONLINE', 'OFFLINE', 'WARNING', 'CRITICAL'], default: 'ONLINE' },
  thresholdConfig: {
    warning: { type: Number, default: 70 },
    critical: { type: Number, default: 90 },
  },
  lastSeen: { type: Date, default: null },
  lastReading: { type: mongoose.Schema.Types.Mixed, default: null },
}, { timestamps: true });

module.exports = mongoose.model('Sensor', sensorSchema);
