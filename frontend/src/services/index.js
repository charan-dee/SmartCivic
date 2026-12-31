import api from './api';

export const authService = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  getMe: () => api.get('/auth/me'),
  updateProfile: (data) => api.put('/auth/profile', data),
  changePassword: (data) => api.put('/auth/password', data),
};

export const complaintService = {
  create: (formData) => api.post('/complaints', formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  getAll: (params) => api.get('/complaints', { params }),
  getById: (id) => api.get(`/complaints/${id}`),
  update: (id, data) => api.put(`/complaints/${id}`, data),
  submitFeedback: (id, data) => api.post(`/complaints/${id}/feedback`, data),
  getNearby: (params) => api.get('/complaints/nearby', { params }),
  getHeatmap: (params) => api.get('/complaints/heatmap', { params }),
};

export const adminService = {
  getUsers: (params) => api.get('/admin/users', { params }),
  updateUser: (id, data) => api.put(`/admin/users/${id}`, data),
  createOfficer: (data) => api.post('/admin/officers', data),
  assignComplaint: (id, data) => api.post(`/admin/complaints/${id}/assign`, data),
  reassignComplaint: (id, data) => api.post(`/admin/complaints/${id}/reassign`, data),
  getAnnouncements: () => api.get('/admin/announcements'),
  createAnnouncement: (data) => api.post('/admin/announcements', data),
  getAuditLogs: () => api.get('/admin/audit-logs'),
  acknowledgeAlert: (id) => api.put(`/admin/alerts/${id}/acknowledge`),
};

export const officerService = {
  getComplaints: (params) => api.get('/officer/complaints', { params }),
  updateStatus: (id, data) => api.put(`/officer/complaints/${id}/status`, data),
  uploadEvidence: (id, formData) => api.post(`/officer/complaints/${id}/evidence`, formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  getAlerts: () => api.get('/officer/alerts'),
  getStats: () => api.get('/officer/stats'),
};

export const sensorService = {
  getAll: (params) => api.get('/sensors', { params }),
  getById: (id) => api.get(`/sensors/${id}`),
  getReadings: (params) => api.get('/sensors/readings', { params }),
  getAlerts: (params) => api.get('/sensors/alerts', { params }),
  getStats: () => api.get('/sensors/stats'),
  updateThreshold: (id, data) => api.put(`/sensors/${id}/threshold`, data),
};

export const analyticsService = {
  getOverview: () => api.get('/analytics/overview'),
  getCitizenStats: () => api.get('/analytics/citizen'),
  getComplaintAnalytics: (params) => api.get('/analytics/complaints', { params }),
  getSensorAnalytics: (params) => api.get('/analytics/sensors', { params }),
};

export const aiService = {
  getRecommendations: () => api.get('/ai/recommendations'),
};
