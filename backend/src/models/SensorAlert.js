const mongoose = require('mongoose');

const sensorAlertSchema = new mongoose.Schema({
  sensorId: { type: String, required: true },
  sensorType: { type: String, required: true },
  zone: { type: String, default: '' },
  severity: { type: String, enum: ['NORMAL', 'WARNING', 'CRITICAL'], required: true },
  message: { type: String, required: true },
  reading: { type: mongoose.Schema.Types.Mixed },
  acknowledged: { type: Boolean, default: false },
  acknowledgedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  acknowledgedAt: { type: Date, default: null },
}, { timestamps: true });

sensorAlertSchema.index({ sensorId: 1, createdAt: -1 });
sensorAlertSchema.index({ acknowledged: 1 });

module.exports = mongoose.model('SensorAlert', sensorAlertSchema);
