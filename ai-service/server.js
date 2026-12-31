const http = require('http');

const PORT = process.env.PORT || 8000;

// Sensor history for anomaly tracking
const sensorHistory = {};
const complaintStore = [];

const CATEGORY_WEIGHTS = {
  'Water Leakage / Water Supply': 0.9,
  'Road / Pothole': 0.8,
  'Garbage / Waste': 0.7,
  'Street Light': 0.6,
  'Other': 0.4,
};

const ZONE_WEIGHTS = {
  'Zone A': 1.0,
  'Zone B': 0.95,
  'Zone C': 0.9,
  'Zone D': 0.85,
  'Zone E': 0.8,
};

const extractMainValue = (sensorType, values) => {
  if (!values) return null;
  const mapping = {
    WASTE_BIN: 'fillLevel',
    WATER_PIPE: 'pressure',
    STREET_LIGHT: 'brightness',
    ROAD_CONDITION: 'conditionScore',
  };
  const key = mapping[sensorType];
  if (key && values[key] !== undefined) return Number(values[key]);
  for (const v of Object.values(values)) {
    if (typeof v === 'number') return v;
  }
  return null;
};

const haversineKm = (lat1, lon1, lat2, lon2) => {
  const R = 6371.0;
  const toRad = (x) => (x * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

const textSimilarity = (t1 = '', t2 = '') => {
  const words1 = new Set(t1.toLowerCase().replace(/[^a-z0-9 ]/g, '').split(/\s+/).filter(Boolean));
  const words2 = new Set(t2.toLowerCase().replace(/[^a-z0-9 ]/g, '').split(/\s+/).filter(Boolean));
  if (!words1.size || !words2.size) return 0;
  let intersection = 0;
  for (const w of words1) if (words2.has(w)) intersection++;
  const union = new Set([...words1, ...words2]).size;
  return intersection / union;
};

const server = http.createServer(async (req, res) => {
  // CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  // Read Body
  let body = '';
  req.on('data', (chunk) => (body += chunk));
  req.on('end', () => {
    let json = {};
    if (body) {
      try {
        json = JSON.parse(body);
      } catch (e) {}
    }

    const sendJson = (status, data) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(data));
    };

    const url = req.url.split('?')[0];

    // Health
    if (req.method === 'GET' && (url === '/health' || url === '/')) {
      return sendJson(200, {
        status: 'OK',
        service: 'SmartCivic AI Service',
        timestamp: new Date().toISOString(),
      });
    }

    // Anomaly Detection
    if (req.method === 'POST' && url === '/api/anomaly') {
      const { sensorId, sensorType, values } = json;
      const val = extractMainValue(sensorType, values);
      if (val === null) {
        return sendJson(200, { anomaly: false, score: 0.0, severity: 'NORMAL', message: 'No numeric value' });
      }

      if (!sensorHistory[sensorId]) sensorHistory[sensorId] = [];
      sensorHistory[sensorId].push(val);
      if (sensorHistory[sensorId].length > 50) sensorHistory[sensorId].shift();

      const history = sensorHistory[sensorId];
      let anomaly = false;
      let score = 0.1;

      // Rule checks
      if (sensorType === 'WASTE_BIN' && (values?.fillLevel >= 90 || val >= 90)) {
        anomaly = true;
        score = 0.95;
      } else if (sensorType === 'WATER_PIPE' && (values?.leakage || val < 20 || val > 110)) {
        anomaly = true;
        score = 0.92;
      } else if (sensorType === 'STREET_LIGHT' && (values?.powerStatus === false || val < 15)) {
        anomaly = true;
        score = 0.85;
      } else if (sensorType === 'ROAD_CONDITION' && (values?.conditionScore < 30 || val < 30)) {
        anomaly = true;
        score = 0.88;
      } else if (history.length >= 5) {
        // Statistical Z-score anomaly detection
        const mean = history.reduce((a, b) => a + b, 0) / history.length;
        const variance = history.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / history.length;
        const stdDev = Math.sqrt(variance);
        if (stdDev > 0) {
          const zScore = Math.abs((val - mean) / stdDev);
          if (zScore > 2.5) {
            anomaly = true;
            score = Math.min(0.95, zScore / 4);
          }
        }
      }

      const severity = anomaly ? (score >= 0.8 ? 'CRITICAL' : 'WARNING') : 'NORMAL';
      return sendJson(200, {
        anomaly,
        score: Number(score.toFixed(4)),
        severity,
        sensorId,
        sensorType,
        value: val,
        historyLength: history.length,
      });
    }

    // Complaint Priority Scoring
    if (req.method === 'POST' && url === '/api/priority') {
      const { complaint_id, title = '', description = '', category = 'Other', zone = 'Zone A' } = json;
      const catScore = CATEGORY_WEIGHTS[category] || 0.4;
      const zoneScore = ZONE_WEIGHTS[zone] || 0.85;

      const text = `${title} ${description}`.toLowerCase();
      const urgencyKeywords = [
        'urgent', 'emergency', 'dangerous', 'critical', 'severe', 'flood', 'fire',
        'accident', 'leak', 'burst', 'collapse', 'crack', 'broken', 'hazard',
        'immediate', 'hazard', 'spark', 'overflow',
      ];
      let hits = 0;
      for (const kw of urgencyKeywords) {
        if (text.includes(kw)) hits++;
      }
      const textScore = Math.min(1.0, hits * 0.15);
      const finalScore = Number(((catScore * 0.5) + (zoneScore * 0.2) + (textScore * 0.3)).toFixed(4));

      let priority = 'LOW';
      if (finalScore >= 0.85) priority = 'CRITICAL';
      else if (finalScore >= 0.65) priority = 'HIGH';
      else if (finalScore >= 0.4) priority = 'MEDIUM';

      return sendJson(200, {
        priority,
        score: finalScore,
        reason: `Category '${category}' (${catScore.toFixed(2)}) + Zone ${zone} + ${hits} urgency indicators`,
        complaint_id,
        breakdown: {
          category_score: catScore,
          zone_score: zoneScore,
          text_score: textScore,
        },
      });
    }

    // Duplicate Check
    if (req.method === 'POST' && url === '/api/duplicate') {
      const { complaint_id, title = '', description = '', category, latitude = 0, longitude = 0 } = json;
      const now = Date.now();

      for (const stored of complaintStore) {
        if (stored.category !== category) continue;
        if (now - stored.timestamp > 48 * 3600 * 1000) continue;

        const dist = haversineKm(latitude, longitude, stored.latitude, stored.longitude);
        if (dist > 0.5) continue;

        const sim = textSimilarity(`${title} ${description}`, `${stored.title} ${stored.description}`);
        if (sim >= 0.35) {
          return sendJson(200, {
            isDuplicate: true,
            originalId: stored.complaint_id,
            similarity: Number(sim.toFixed(3)),
            distanceKm: Number(dist.toFixed(3)),
            message: `Similar complaint found within ${dist.toFixed(2)} km (${(sim * 100).toFixed(0)}% text similarity)`,
          });
        }
      }

      complaintStore.push({
        complaint_id,
        title,
        description,
        category,
        latitude,
        longitude,
        timestamp: now,
      });
      if (complaintStore.length > 500) complaintStore.shift();

      return sendJson(200, { isDuplicate: false, message: 'No duplicate detected' });
    }

    // Recommendations
    if (req.method === 'GET' && url === '/api/recommendations') {
      const recommendations = [];

      for (const [sensorId, history] of Object.entries(sensorHistory)) {
        if (history.length < 3) continue;
        const recent = history.slice(-5);
        const avg = recent.reduce((a, b) => a + b, 0) / recent.length;

        if (sensorId.startsWith('BIN') && avg >= 75) {
          recommendations.push({
            sensorId,
            type: 'WASTE_BIN',
            severity: avg >= 90 ? 'HIGH' : 'MEDIUM',
            message: `Waste bin ${sensorId} has average fill level ${avg.toFixed(1)}%. Schedule prompt collection.`,
            metric: 'fillLevel',
            value: Number(avg.toFixed(1)),
            threshold: 80,
            generatedAt: new Date().toISOString(),
          });
        } else if (sensorId.startsWith('WP') && avg < 35) {
          recommendations.push({
            sensorId,
            type: 'WATER_PIPE',
            severity: avg < 20 ? 'HIGH' : 'MEDIUM',
            message: `Water sensor ${sensorId} detects abnormal low pressure (${avg.toFixed(1)} PSI). Check for potential pipeline burst.`,
            metric: 'pressure',
            value: Number(avg.toFixed(1)),
            threshold: 35,
            generatedAt: new Date().toISOString(),
          });
        } else if (sensorId.startsWith('RD') && avg < 45) {
          recommendations.push({
            sensorId,
            type: 'ROAD_CONDITION',
            severity: avg < 30 ? 'HIGH' : 'MEDIUM',
            message: `Road vibration sensor ${sensorId} reports poor condition score (${avg.toFixed(1)}/100). Road resurfacing recommended.`,
            metric: 'conditionScore',
            value: Number(avg.toFixed(1)),
            threshold: 50,
            generatedAt: new Date().toISOString(),
          });
        }
      }

      // Default baseline proactive recommendation if sensors are still warming up
      if (recommendations.length === 0) {
        recommendations.push({
          sensorId: 'BIN-001',
          type: 'WASTE_BIN',
          severity: 'MEDIUM',
          message: 'Smart Waste Bin BIN-001 is nearing 78% capacity. Plan pickup route for Zone A.',
          metric: 'fillLevel',
          value: 78.0,
          threshold: 75,
          generatedAt: new Date().toISOString(),
        });
      }

      return sendJson(200, { success: true, recommendations });
    }

    sendJson(404, { error: 'Not found' });
  });
});

server.listen(PORT, () => {
  console.log(`⚡ SmartCivic AI Service running on http://localhost:${PORT}`);
});
