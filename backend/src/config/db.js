const mongoose = require('mongoose');
const logger = require('../utils/logger');
const User = require('../models/User');
const { seedDatabase } = require('../seed');

let mongoServer = null;

const connectDB = async () => {
  const mongoUri = process.env.MONGO_URI || 'mongodb://localhost:27017/smartcivic';

  try {
    logger.info(`Attempting connection to MongoDB at: ${mongoUri}`);
    const conn = await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 2500,
    });
    logger.info(`✅ MongoDB Connected: ${conn.connection.host}`);

    // Check if seeding is needed
    const count = await User.countDocuments();
    if (count === 0) {
      logger.info('Database empty, auto-seeding demo data...');
      await seedDatabase(false);
      logger.info('✅ Auto-seed completed successfully');
    }
    return conn;
  } catch (error) {
    logger.warn(`External MongoDB connection failed (${error.message}). Falling back to Embedded MongoDB...`);

    try {
      const { MongoMemoryServer } = require('mongodb-memory-server');
      mongoServer = await MongoMemoryServer.create({
        instance: { dbName: 'smartcivic' },
      });
      const uri = mongoServer.getUri();
      logger.info(`Embedded MongoDB started at: ${uri}`);

      const conn = await mongoose.connect(uri);
      logger.info(`✅ Embedded MongoDB Connected: ${conn.connection.host}`);

      // Seed embedded database
      await seedDatabase(false);
      logger.info('✅ Embedded database seeded with full demo dataset');
      return conn;
    } catch (embeddedErr) {
      logger.error(`Failed to start embedded MongoDB: ${embeddedErr.message}`);
      process.exit(1);
    }
  }
};

module.exports = connectDB;
