require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/User');
const Complaint = require('./models/Complaint');
const Sensor = require('./models/Sensor');
const SensorReading = require('./models/SensorReading');
const SensorAlert = require('./models/SensorAlert');
const Announcement = require('./models/Announcement');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/smartcivic';

const zones = ['Zone A', 'Zone B', 'Zone C', 'Zone D', 'Zone E'];
const BASE_LAT = 12.9716;
const BASE_LNG = 77.5946;

const sensors = [
  // Street lights
  { sensorId: 'SL-001', type: 'STREET_LIGHT', zone: 'Zone A', latitude: 12.975, longitude: 77.596 },
  { sensorId: 'SL-002', type: 'STREET_LIGHT', zone: 'Zone B', latitude: 12.965, longitude: 77.590 },
  { sensorId: 'SL-003', type: 'STREET_LIGHT', zone: 'Zone C', latitude: 12.955, longitude: 77.598 },
  // Waste bins
  { sensorId: 'BIN-001', type: 'WASTE_BIN', zone: 'Zone A', latitude: 12.972, longitude: 77.597 },
  { sensorId: 'BIN-002', type: 'WASTE_BIN', zone: 'Zone B', latitude: 12.962, longitude: 77.592 },
  { sensorId: 'BIN-003', type: 'WASTE_BIN', zone: 'Zone C', latitude: 12.952, longitude: 77.602 },
  { sensorId: 'BIN-004', type: 'WASTE_BIN', zone: 'Zone D', latitude: 12.942, longitude: 77.594 },
  // Water pipes
  { sensorId: 'WP-001', type: 'WATER_PIPE', zone: 'Zone A', latitude: 12.974, longitude: 77.595 },
  { sensorId: 'WP-002', type: 'WATER_PIPE', zone: 'Zone B', latitude: 12.964, longitude: 77.588 },
  { sensorId: 'WP-003', type: 'WATER_PIPE', zone: 'Zone C', latitude: 12.954, longitude: 77.600 },
  // Road sensors
  { sensorId: 'RD-001', type: 'ROAD_CONDITION', zone: 'Zone A', latitude: 12.971, longitude: 77.598 },
  { sensorId: 'RD-002', type: 'ROAD_CONDITION', zone: 'Zone B', latitude: 12.961, longitude: 77.591 },
  { sensorId: 'RD-003', type: 'ROAD_CONDITION', zone: 'Zone D', latitude: 12.941, longitude: 77.593 },
];

const getLastReading = (type) => {
  switch (type) {
    case 'STREET_LIGHT': return { brightness: 85, powerStatus: true, voltage: 220, temperature: 45 };
    case 'WASTE_BIN': return { fillLevel: 62, temperature: 28, humidity: 55 };
    case 'WATER_PIPE': return { pressure: 65, flowRate: 12.5, leakage: false };
    case 'ROAD_CONDITION': return { vibration: 2.1, roughness: 1.8, conditionScore: 72 };
    default: return {};
  }
};

const seedDatabase = async (standalone = true) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      await mongoose.connect(MONGO_URI);
      console.log('Connected to MongoDB');
    }

    // Clear existing data
    await Promise.all([
      User.deleteMany({}),
      Complaint.deleteMany({}),
      Sensor.deleteMany({}),
      SensorReading.deleteMany({}),
      SensorAlert.deleteMany({}),
      Announcement.deleteMany({}),
    ]);
    console.log('Cleared existing data');

    // Create admin
    const admin = await User.create({
      name: 'Admin User',
      email: 'admin@smartcivic.com',
      passwordHash: 'Admin@123',
      role: 'admin',
      phone: '9876543210',
      zone: 'All Zones',
      active: true,
    });
    console.log('Admin created');

    // Create officers
    const officer1 = await User.create({
      name: 'Rajesh Kumar',
      email: 'officer1@smartcivic.com',
      passwordHash: 'Officer@123',
      role: 'officer',
      phone: '9876543211',
      zone: 'Zone A',
      active: true,
    });
    const officer2 = await User.create({
      name: 'Priya Sharma',
      email: 'officer2@smartcivic.com',
      passwordHash: 'Officer@123',
      role: 'officer',
      phone: '9876543212',
      zone: 'Zone B',
      active: true,
    });
    const officer3 = await User.create({
      name: 'Arun Patel',
      email: 'officer3@smartcivic.com',
      passwordHash: 'Officer@123',
      role: 'officer',
      phone: '9876543213',
      zone: 'Zone C',
      active: true,
    });
    console.log('Officers created');

    // Create citizens
    const citizen1 = await User.create({
      name: 'Suresh Iyer',
      email: 'citizen1@smartcivic.com',
      passwordHash: 'Citizen@123',
      role: 'citizen',
      phone: '9876543214',
      zone: 'Zone A',
      active: true,
    });
    const citizen2 = await User.create({
      name: 'Meena Nair',
      email: 'citizen2@smartcivic.com',
      passwordHash: 'Citizen@123',
      role: 'citizen',
      phone: '9876543215',
      zone: 'Zone B',
      active: true,
    });
    const citizen3 = await User.create({
      name: 'Vikram Singh',
      email: 'citizen3@smartcivic.com',
      passwordHash: 'Citizen@123',
      role: 'citizen',
      phone: '9876543216',
      zone: 'Zone C',
      active: true,
    });
    console.log('Citizens created');

    // Create sensors
    const sensorDocs = await Sensor.insertMany(
      sensors.map(s => ({
        ...s,
        status: Math.random() > 0.8 ? 'WARNING' : 'ONLINE',
        lastSeen: new Date(),
        lastReading: getLastReading(s.type),
        thresholdConfig: { warning: 75, critical: 90 },
      }))
    );
    console.log(`Created ${sensorDocs.length} sensors`);

    // Create sensor readings (last 24 hours)
    const readings = [];
    for (let i = 0; i < 200; i++) {
      const sensor = sensors[Math.floor(Math.random() * sensors.length)];
      const hoursAgo = Math.random() * 24;
      const ts = new Date(Date.now() - hoursAgo * 3600000);

      let values = {};
      switch (sensor.type) {
        case 'STREET_LIGHT':
          values = { brightness: Math.floor(Math.random() * 40 + 60), powerStatus: Math.random() > 0.1, voltage: Math.floor(Math.random() * 40 + 200), temperature: Math.floor(Math.random() * 30 + 30) };
          break;
        case 'WASTE_BIN':
          values = { fillLevel: Math.floor(Math.random() * 100), temperature: Math.floor(Math.random() * 15 + 20), humidity: Math.floor(Math.random() * 30 + 40) };
          break;
        case 'WATER_PIPE':
          values = { pressure: Math.floor(Math.random() * 60 + 30), flowRate: parseFloat((Math.random() * 20 + 5).toFixed(1)), leakage: Math.random() > 0.95 };
          break;
        case 'ROAD_CONDITION':
          values = { vibration: parseFloat((Math.random() * 5).toFixed(1)), roughness: parseFloat((Math.random() * 4).toFixed(1)), conditionScore: Math.floor(Math.random() * 60 + 40) };
          break;
      }
      readings.push({
        sensorId: sensor.sensorId,
        sensorType: sensor.type,
        zone: sensor.zone,
        latitude: sensor.latitude,
        longitude: sensor.longitude,
        values,
        timestamp: ts,
      });
    }
    await SensorReading.insertMany(readings);
    console.log('Sensor readings created');

    // Create sensor alerts
    await SensorAlert.insertMany([
      { sensorId: 'BIN-004', sensorType: 'WASTE_BIN', zone: 'Zone D', severity: 'CRITICAL', message: 'Waste bin critically full: 95%', reading: { fillLevel: 95 }, acknowledged: false },
      { sensorId: 'WP-003', sensorType: 'WATER_PIPE', zone: 'Zone C', severity: 'WARNING', message: 'Low water pressure: 32 PSI', reading: { pressure: 32 }, acknowledged: false },
      { sensorId: 'SL-002', sensorType: 'STREET_LIGHT', zone: 'Zone B', severity: 'WARNING', message: 'Street light is off', reading: { powerStatus: false }, acknowledged: true },
      { sensorId: 'RD-002', sensorType: 'ROAD_CONDITION', zone: 'Zone B', severity: 'WARNING', message: 'Degrading road condition score: 42', reading: { conditionScore: 42 }, acknowledged: false },
    ]);
    console.log('Sensor alerts created');

    // Create complaints
    const categories = ['Street Light', 'Garbage / Waste', 'Water Leakage / Water Supply', 'Road / Pothole', 'Other'];
    const statuses = ['SUBMITTED', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'REJECTED'];
    const priorities = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

    const complaints = [];
    const complaintData = [
      { title: 'Street light not working near bus stop', category: 'Street Light', status: 'RESOLVED', priority: 'MEDIUM', citizenId: citizen1._id, assignedOfficerId: officer1._id, zone: 'Zone A', lat: 12.975, lng: 77.596 },
      { title: 'Overflowing garbage bin on main road', category: 'Garbage / Waste', status: 'IN_PROGRESS', priority: 'HIGH', citizenId: citizen2._id, assignedOfficerId: officer2._id, zone: 'Zone B', lat: 12.962, lng: 77.592 },
      { title: 'Large pothole near school', category: 'Road / Pothole', status: 'ASSIGNED', priority: 'CRITICAL', citizenId: citizen3._id, assignedOfficerId: officer3._id, zone: 'Zone C', lat: 12.952, lng: 77.602 },
      { title: 'Water pipe leaking on main street', category: 'Water Leakage / Water Supply', status: 'SUBMITTED', priority: 'HIGH', citizenId: citizen1._id, zone: 'Zone A', lat: 12.974, lng: 77.595 },
      { title: 'Multiple streetlights off in residential area', category: 'Street Light', status: 'SUBMITTED', priority: 'MEDIUM', citizenId: citizen2._id, zone: 'Zone B', lat: 12.965, lng: 77.590 },
      { title: 'Road crack near intersection', category: 'Road / Pothole', status: 'RESOLVED', priority: 'LOW', citizenId: citizen3._id, assignedOfficerId: officer1._id, zone: 'Zone A', lat: 12.971, lng: 77.598 },
      { title: 'No water supply since 3 days', category: 'Water Leakage / Water Supply', status: 'IN_PROGRESS', priority: 'CRITICAL', citizenId: citizen1._id, assignedOfficerId: officer2._id, zone: 'Zone B', lat: 12.964, lng: 77.588 },
      { title: 'Garbage not collected for a week', category: 'Garbage / Waste', status: 'SUBMITTED', priority: 'HIGH', citizenId: citizen2._id, zone: 'Zone D', lat: 12.942, lng: 77.594 },
    ];

    for (let i = 0; i < complaintData.length; i++) {
      const d = complaintData[i];
      const daysAgo = Math.floor(Math.random() * 20);
      const createdAt = new Date(Date.now() - daysAgo * 86400000);
      const assignedAt = d.assignedOfficerId ? new Date(createdAt.getTime() + 3600000) : null;
      const resolvedAt = d.status === 'RESOLVED' ? new Date(createdAt.getTime() + 86400000 * 2) : null;

      complaints.push({
        complaintId: `SC-${1000 + i}`,
        citizenId: d.citizenId,
        assignedOfficerId: d.assignedOfficerId || null,
        title: d.title,
        description: `Detailed description of the issue: ${d.title}. This needs urgent attention from the civic authorities. The issue has been persisting for several days and affecting residents in the area.`,
        category: d.category,
        latitude: d.lat,
        longitude: d.lng,
        location: `${d.zone} Main Road, SmartCity`,
        zone: d.zone,
        status: d.status,
        priority: d.priority,
        priorityReason: `AI assigned based on category criticality and zone reports`,
        aiPriorityScore: Math.random() * 0.5 + 0.5,
        photos: [],
        resolutionPhotos: [],
        resolutionNotes: d.status === 'RESOLVED' ? 'Issue resolved by field officer. Area cleaned and repaired.' : '',
        feedback: d.status === 'RESOLVED' ? { rating: 4, comment: 'Issue resolved promptly', submittedAt: resolvedAt } : { rating: null, comment: '', submittedAt: null },
        assignedAt,
        resolvedAt,
        createdAt,
        updatedAt: new Date(),
      });
    }

    await Complaint.insertMany(complaints);
    console.log(`Created ${complaints.length} complaints`);

    // Create announcements
    await Announcement.insertMany([
      {
        title: 'Scheduled Water Supply Interruption',
        content: 'Water supply will be interrupted in Zone A and Zone B on September 12, 2026 from 9 AM to 1 PM for pipeline maintenance.',
        type: 'MAINTENANCE',
        zones: ['Zone A', 'Zone B'],
        active: true,
        createdBy: admin._id,
      },
      {
        title: 'New Complaint Portal Feature',
        content: 'Citizens can now track their complaints in real-time and receive status notifications. Download our updates from the portal.',
        type: 'INFO',
        zones: [],
        active: true,
        createdBy: admin._id,
      },
      {
        title: 'Road Repair Work — Zone C',
        content: 'Major road repair work will be conducted in Zone C from September 10-15. Expect traffic diversions.',
        type: 'WARNING',
        zones: ['Zone C'],
        active: true,
        createdBy: admin._id,
      },
    ]);
    console.log('Announcements created');

    console.log('\n========================================');
    console.log('DATABASE SEEDED SUCCESSFULLY!');
    console.log('========================================');
    console.log('Demo Credentials:');
    console.log('  Admin:    admin@smartcivic.com   / Admin@123');
    console.log('  Officer1: officer1@smartcivic.com / Officer@123');
    console.log('  Officer2: officer2@smartcivic.com / Officer@123');
    console.log('  Officer3: officer3@smartcivic.com / Officer@123');
    console.log('  Citizen1: citizen1@smartcivic.com / Citizen@123');
    console.log('  Citizen2: citizen2@smartcivic.com / Citizen@123');
    console.log('  Citizen3: citizen3@smartcivic.com / Citizen@123');
    console.log('========================================\n');

    if (standalone) {
      await mongoose.disconnect();
      process.exit(0);
    }
    return true;
  } catch (error) {
    console.error('Seed error:', error);
    if (standalone) process.exit(1);
    throw error;
  }
};

if (require.main === module) {
  seedDatabase(true);
}

module.exports = { seedDatabase };
