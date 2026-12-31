const mongoose = require('mongoose');

const sensorReadingSchema = new mongoose.Schema({
  sensorId: { type: String, required: true },
  sensorType: { type: String, required: true },
  zone: { type: String, default: '' },
  latitude: { type: Number },
  longitude: { type: Number },
  values: { type: mongoose.Schema.Types.Mixed, required: true },
  isAnomaly: { type: Boolean, default: false },
  anomalyScore: { type: Number, default: 0 },
  timestamp: { type: Date, default: Date.now },
}, { timestamps: true });

sensorReadingSchema.index({ sensorId: 1, timestamp: -1 });
sensorReadingSchema.index({ timestamp: -1 });

module.exports = mongoose.model('SensorReading', sensorReadingSchema);
