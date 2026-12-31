const mongoose = require('mongoose');
const { v4: uuidv4 } = require('uuid');

const complaintSchema = new mongoose.Schema({
  complaintId: { type: String, default: () => `SC-${Date.now()}`, unique: true },
  citizenId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  assignedOfficerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  title: { type: String, required: true, trim: true },
  description: { type: String, required: true },
  category: {
    type: String,
    enum: ['Street Light', 'Garbage / Waste', 'Water Leakage / Water Supply', 'Road / Pothole', 'Other'],
    required: true,
  },
  latitude: { type: Number, required: true },
  longitude: { type: Number, required: true },
  location: { type: String, default: '' },
  zone: { type: String, default: 'Zone A' },
  status: {
    type: String,
    enum: ['SUBMITTED', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'REJECTED'],
    default: 'SUBMITTED',
  },
  priority: { type: String, enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'], default: 'MEDIUM' },
  priorityReason: { type: String, default: '' },
  aiPriorityScore: { type: Number, default: 0 },
  photos: [{ type: String }],
  resolutionPhotos: [{ type: String }],
  resolutionNotes: { type: String, default: '' },
  duplicateOf: { type: mongoose.Schema.Types.ObjectId, ref: 'Complaint', default: null },
  isDuplicate: { type: Boolean, default: false },
  feedback: {
    rating: { type: Number, min: 1, max: 5, default: null },
    comment: { type: String, default: '' },
    submittedAt: { type: Date, default: null },
  },
  assignedAt: { type: Date, default: null },
  resolvedAt: { type: Date, default: null },
}, { timestamps: true });

complaintSchema.index({ latitude: 1, longitude: 1 });
complaintSchema.index({ citizenId: 1 });
complaintSchema.index({ assignedOfficerId: 1 });
complaintSchema.index({ status: 1 });
complaintSchema.index({ category: 1 });
complaintSchema.index({ zone: 1 });

module.exports = mongoose.model('Complaint', complaintSchema);
