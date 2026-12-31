const mqtt = require('mqtt');
const Sensor = require('../models/Sensor');
const SensorReading = require('../models/SensorReading');
const SensorAlert = require('../models/SensorAlert');
const aiService = require('../services/aiService');
const logger = require('../utils/logger');

let client = null;
let ioRef = null;

const TOPICS = [
  'smartcivic/sensors/streetlight/#',
  'smartcivic/sensors/waste/#',
  'smartcivic/sensors/water/#',
  'smartcivic/sensors/road/#',
];

const getThresholdSeverity = (sensorType, values) => {
  let mainValue = null;
  let field = '';

  switch (sensorType) {
    case 'WASTE_BIN':
      mainValue = values.fillLevel;
      field = 'fillLevel';
      if (mainValue >= 90) return { severity: 'CRITICAL', message: `Waste bin critically full: ${mainValue}%` };
      if (mainValue >= 75) return { severity: 'WARNING', message: `Waste bin filling up: ${mainValue}%` };
      break;
    case 'WATER_PIPE':
      mainValue = values.pressure;
      if (values.leakage === true || values.leakage === 1) return { severity: 'CRITICAL', message: 'Water leakage detected!' };
      if (mainValue < 20) return { severity: 'CRITICAL', message: `Very low water pressure: ${mainValue} PSI` };
      if (mainValue < 40) return { severity: 'WARNING', message: `Low water pressure: ${mainValue} PSI` };
      if (mainValue > 120) return { severity: 'CRITICAL', message: `Very high water pressure: ${mainValue} PSI` };
      if (mainValue > 90) return { severity: 'WARNING', message: `High water pressure: ${mainValue} PSI` };
      break;
    case 'STREET_LIGHT':
      if (values.powerStatus === false || values.powerStatus === 0) return { severity: 'WARNING', message: 'Street light is off' };
      if (values.voltage < 180) return { severity: 'WARNING', message: `Low voltage: ${values.voltage}V` };
      if (values.temperature > 80) return { severity: 'CRITICAL', message: `Overheating: ${values.temperature}°C` };
      break;
    case 'ROAD_CONDITION':
      mainValue = values.conditionScore;
      if (mainValue < 30) return { severity: 'CRITICAL', message: `Poor road condition score: ${mainValue}` };
      if (mainValue < 50) return { severity: 'WARNING', message: `Degrading road condition score: ${mainValue}` };
      break;
  }
  return null;
};

const processMessage = async (topic, message) => {
  try {
    const payload = JSON.parse(message.toString());
    const { sensorId, sensorType, zone, latitude, longitude, timestamp, data } = payload;

    if (!sensorId || !sensorType) return;

    // Upsert sensor record
    await Sensor.findOneAndUpdate(
      { sensorId },
      {
        sensorId, type: sensorType, zone: zone || 'Zone A',
        latitude: latitude || 0, longitude: longitude || 0,
        lastSeen: new Date(timestamp || Date.now()),
        lastReading: data,
        status: 'ONLINE',
      },
      { upsert: true, new: true }
    );

    // Store reading
    const reading = await SensorReading.create({
      sensorId, sensorType, zone: zone || 'Zone A',
      latitude, longitude,
      values: data,
      timestamp: new Date(timestamp || Date.now()),
    });

    // Check thresholds for alerts
    const alertInfo = getThresholdSeverity(sensorType, data);
    if (alertInfo) {
      const alert = await SensorAlert.create({
        sensorId, sensorType,
        zone: zone || 'Zone A',
        severity: alertInfo.severity,
        message: alertInfo.message,
        reading: data,
      });

      // Update sensor status
      await Sensor.findOneAndUpdate({ sensorId }, { status: alertInfo.severity });

      // Emit to admin clients via socket
      if (ioRef) {
        ioRef.to('admin').emit('sensor_alert', { alert });
      }
    }

    // Run AI anomaly detection (async, non-blocking)
    aiService.detectAnomaly({ sensorId, sensorType, zone, values: data }).then(async (result) => {
      if (result && result.anomaly) {
        await SensorReading.findByIdAndUpdate(reading._id, {
          isAnomaly: true,
          anomalyScore: result.score || 0,
        });
        if (ioRef) {
          ioRef.to('admin').emit('sensor_anomaly', { sensorId, sensorType, zone, result });
        }
      }
    }).catch(() => {});

    // Emit live reading to connected clients
    if (ioRef) {
      ioRef.emit('sensor_reading', { sensorId, sensorType, zone, data, timestamp: new Date() });
    }

  } catch (error) {
    logger.error(`MQTT message processing error: ${error.message}`);
  }
};

const connectMQTT = (io) => {
  ioRef = io;
  const brokerUrl = process.env.MQTT_BROKER_URL || 'mqtt://localhost:1883';

  logger.info(`Connecting to MQTT broker: ${brokerUrl}`);

  client = mqtt.connect(brokerUrl, {
    clientId: `smartcivic-backend-${Date.now()}`,
    reconnectPeriod: 5000,
    connectTimeout: 10000,
  });

  client.on('connect', () => {
    logger.info('MQTT broker connected');
    TOPICS.forEach(topic => {
      client.subscribe(topic, (err) => {
        if (err) logger.error(`MQTT subscribe error for ${topic}: ${err.message}`);
        else logger.info(`Subscribed to: ${topic}`);
      });
    });
  });

  client.on('message', (topic, message) => {
    processMessage(topic, message);
  });

  client.on('error', (err) => {
    logger.error(`MQTT error: ${err.message}`);
  });

  client.on('disconnect', () => {
    logger.warn('MQTT broker disconnected');
  });

  client.on('reconnect', () => {
    logger.info('MQTT reconnecting...');
  });

  return client;
};

module.exports = { connectMQTT };
