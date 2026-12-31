require('dotenv').config();
const mqtt = require('mqtt');

const BROKER_URL = process.env.MQTT_BROKER_URL || 'mqtt://localhost:1883';
const INTERVAL_MS = parseInt(process.env.PUBLISH_INTERVAL_MS) || 5000;
const ANOMALY_PROB = parseFloat(process.env.ANOMALY_PROBABILITY) || 0.08;

// ─── Sensor Definitions ──────────────────────────────────────────────────────
const SENSORS = [
  // Street Lights
  { sensorId: 'SL-001', sensorType: 'STREET_LIGHT', zone: 'Zone A', topic: 'smartcivic/sensors/streetlight/SL-001', latitude: 12.975, longitude: 77.596 },
  { sensorId: 'SL-002', sensorType: 'STREET_LIGHT', zone: 'Zone B', topic: 'smartcivic/sensors/streetlight/SL-002', latitude: 12.965, longitude: 77.590 },
  { sensorId: 'SL-003', sensorType: 'STREET_LIGHT', zone: 'Zone C', topic: 'smartcivic/sensors/streetlight/SL-003', latitude: 12.955, longitude: 77.598 },
  // Waste Bins
  { sensorId: 'BIN-001', sensorType: 'WASTE_BIN', zone: 'Zone A', topic: 'smartcivic/sensors/waste/BIN-001', latitude: 12.972, longitude: 77.597 },
  { sensorId: 'BIN-002', sensorType: 'WASTE_BIN', zone: 'Zone B', topic: 'smartcivic/sensors/waste/BIN-002', latitude: 12.962, longitude: 77.592 },
  { sensorId: 'BIN-003', sensorType: 'WASTE_BIN', zone: 'Zone C', topic: 'smartcivic/sensors/waste/BIN-003', latitude: 12.952, longitude: 77.602 },
  { sensorId: 'BIN-004', sensorType: 'WASTE_BIN', zone: 'Zone D', topic: 'smartcivic/sensors/waste/BIN-004', latitude: 12.942, longitude: 77.594 },
  // Water Pipes
  { sensorId: 'WP-001', sensorType: 'WATER_PIPE', zone: 'Zone A', topic: 'smartcivic/sensors/water/WP-001', latitude: 12.974, longitude: 77.595 },
  { sensorId: 'WP-002', sensorType: 'WATER_PIPE', zone: 'Zone B', topic: 'smartcivic/sensors/water/WP-002', latitude: 12.964, longitude: 77.588 },
  { sensorId: 'WP-003', sensorType: 'WATER_PIPE', zone: 'Zone C', topic: 'smartcivic/sensors/water/WP-003', latitude: 12.954, longitude: 77.600 },
  // Road Condition
  { sensorId: 'RD-001', sensorType: 'ROAD_CONDITION', zone: 'Zone A', topic: 'smartcivic/sensors/road/RD-001', latitude: 12.971, longitude: 77.598 },
  { sensorId: 'RD-002', sensorType: 'ROAD_CONDITION', zone: 'Zone B', topic: 'smartcivic/sensors/road/RD-002', latitude: 12.961, longitude: 77.591 },
  { sensorId: 'RD-003', sensorType: 'ROAD_CONDITION', zone: 'Zone D', topic: 'smartcivic/sensors/road/RD-003', latitude: 12.941, longitude: 77.593 },
];

// ─── Stateful sensor memory (for realistic trends) ───────────────────────────
const sensorState = {};
SENSORS.forEach(s => {
  switch (s.sensorType) {
    case 'WASTE_BIN':
      sensorState[s.sensorId] = { fillLevel: Math.random() * 50 + 10 };
      break;
    case 'STREET_LIGHT':
      sensorState[s.sensorId] = { voltage: 220, temperature: 40 };
      break;
    case 'WATER_PIPE':
      sensorState[s.sensorId] = { pressure: 65 };
      break;
    case 'ROAD_CONDITION':
      sensorState[s.sensorId] = { conditionScore: Math.random() * 30 + 55 };
      break;
  }
});

// ─── Data Generators ─────────────────────────────────────────────────────────
const rand = (min, max) => Math.random() * (max - min) + min;
const randInt = (min, max) => Math.floor(rand(min, max));
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const isAnomaly = () => Math.random() < ANOMALY_PROB;

const generateStreetLight = (sensor) => {
  const st = sensorState[sensor.sensorId];
  st.voltage = clamp(st.voltage + rand(-5, 5), 180, 240);
  st.temperature = clamp(st.temperature + rand(-2, 2), 30, 95);
  const anomaly = isAnomaly();
  return {
    brightness: anomaly ? randInt(0, 20) : randInt(70, 100),
    powerStatus: anomaly ? false : true,
    voltage: anomaly ? randInt(150, 175) : Math.round(st.voltage),
    temperature: anomaly ? randInt(82, 95) : Math.round(st.temperature),
  };
};

const generateWasteBin = (sensor) => {
  const st = sensorState[sensor.sensorId];
  // Bins slowly fill up, then reset when emptied
  st.fillLevel = clamp(st.fillLevel + rand(0.2, 1.5), 0, 100);
  if (st.fillLevel >= 95) st.fillLevel = randInt(5, 20); // simulated emptying
  const anomaly = isAnomaly();
  return {
    fillLevel: anomaly ? randInt(92, 100) : Math.round(st.fillLevel),
    temperature: Math.round(rand(20, 38)),
    humidity: Math.round(rand(40, 85)),
  };
};

const generateWaterPipe = (sensor) => {
  const st = sensorState[sensor.sensorId];
  st.pressure = clamp(st.pressure + rand(-3, 3), 25, 120);
  const anomaly = isAnomaly();
  return {
    pressure: anomaly ? randInt(10, 25) : Math.round(st.pressure),
    flowRate: parseFloat(rand(5, 25).toFixed(1)),
    leakage: anomaly ? true : false,
  };
};

const generateRoadCondition = (sensor) => {
  const st = sensorState[sensor.sensorId];
  st.conditionScore = clamp(st.conditionScore + rand(-1, 0.2), 20, 100);
  const anomaly = isAnomaly();
  return {
    vibration: parseFloat(rand(0.5, anomaly ? 8 : 4).toFixed(2)),
    roughness: parseFloat(rand(0.5, anomaly ? 5 : 3).toFixed(2)),
    conditionScore: anomaly ? randInt(15, 30) : Math.round(st.conditionScore),
  };
};

const generateReading = (sensor) => {
  switch (sensor.sensorType) {
    case 'STREET_LIGHT': return generateStreetLight(sensor);
    case 'WASTE_BIN': return generateWasteBin(sensor);
    case 'WATER_PIPE': return generateWaterPipe(sensor);
    case 'ROAD_CONDITION': return generateRoadCondition(sensor);
    default: return {};
  }
};

// ─── MQTT Connection & Publishing ─────────────────────────────────────────────
const client = mqtt.connect(BROKER_URL, {
  clientId: `smartcivic-simulator-${Date.now()}`,
  reconnectPeriod: 5000,
  connectTimeout: 15000,
});

let publishInterval = null;
let sensorIndex = 0;

const publishNext = () => {
  if (!client.connected) return;

  // Publish one sensor per tick, cycling through all sensors
  const sensor = SENSORS[sensorIndex % SENSORS.length];
  sensorIndex++;

  const data = generateReading(sensor);
  const payload = JSON.stringify({
    sensorId: sensor.sensorId,
    sensorType: sensor.sensorType,
    zone: sensor.zone,
    latitude: sensor.latitude,
    longitude: sensor.longitude,
    timestamp: new Date().toISOString(),
    data,
  });

  client.publish(sensor.topic, payload, { qos: 1 }, (err) => {
    if (err) {
      console.error(`[${new Date().toISOString()}] Publish error for ${sensor.sensorId}: ${err.message}`);
    } else {
      const mainVal = data.fillLevel ?? data.pressure ?? data.brightness ?? data.conditionScore ?? '—';
      console.log(`[${new Date().toISOString()}] ✔ ${sensor.sensorType.padEnd(15)} ${sensor.sensorId.padEnd(8)} | zone=${sensor.zone} | val=${mainVal}`);
    }
  });
};

client.on('connect', () => {
  console.log(`\n╔══════════════════════════════════════════╗`);
  console.log(`║     SmartCivic Sensor Simulator         ║`);
  console.log(`╚══════════════════════════════════════════╝`);
  console.log(`Connected to MQTT broker: ${BROKER_URL}`);
  console.log(`Simulating ${SENSORS.length} sensors | Interval: ${INTERVAL_MS}ms\n`);

  publishInterval = setInterval(publishNext, INTERVAL_MS);
});

client.on('error', (err) => {
  console.error(`MQTT error: ${err.message}`);
});

client.on('disconnect', () => {
  console.warn('Disconnected from MQTT broker. Reconnecting...');
  if (publishInterval) clearInterval(publishInterval);
});

client.on('reconnect', () => {
  console.log('Reconnecting to MQTT broker...');
});

process.on('SIGINT', () => {
  console.log('\nShutting down sensor simulator...');
  if (publishInterval) clearInterval(publishInterval);
  client.end(true, () => process.exit(0));
});
