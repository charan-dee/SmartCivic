import os
import math
import re
import random
from datetime import datetime, timedelta
from typing import Optional, List, Dict, Any

import numpy as np
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sklearn.ensemble import IsolationForest
from dotenv import load_dotenv

load_dotenv()

app = FastAPI(
    title="SmartCivic AI Service",
    description="AI-assisted decision support for SmartCivic platform",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── In-memory sensor history for anomaly detection ──────────────────────────
sensor_history: Dict[str, List[float]] = {}
HISTORY_WINDOW = 50  # keep last 50 readings per sensor

# Pre-train IsolationForest with synthetic "normal" data so it works immediately
_iso_forest = IsolationForest(contamination=0.1, random_state=42)
_normal_training = np.random.normal(50, 15, (300, 1))
_iso_forest.fit(_normal_training)

# ─── In-memory complaint store for duplicate detection ───────────────────────
complaint_store: List[Dict] = []

# ─── Category weights for priority scoring ───────────────────────────────────
CATEGORY_WEIGHTS = {
    "Water Leakage / Water Supply": 0.9,
    "Road / Pothole": 0.8,
    "Garbage / Waste": 0.7,
    "Street Light": 0.6,
    "Other": 0.4,
}

ZONE_WEIGHTS = {
    "Zone A": 1.0,
    "Zone B": 0.95,
    "Zone C": 0.9,
    "Zone D": 0.85,
    "Zone E": 0.8,
}

# ─── Schemas ─────────────────────────────────────────────────────────────────
class SensorAnomalyRequest(BaseModel):
    sensorId: str
    sensorType: str
    zone: Optional[str] = "Zone A"
    values: Dict[str, Any]

class ComplaintPriorityRequest(BaseModel):
    complaint_id: str
    title: str
    description: str
    category: str
    zone: Optional[str] = "Zone A"
    latitude: Optional[float] = 0.0
    longitude: Optional[float] = 0.0

class DuplicateCheckRequest(BaseModel):
    complaint_id: str
    title: str
    description: str
    category: str
    latitude: float
    longitude: float

# ─── Helpers ─────────────────────────────────────────────────────────────────
def extract_main_value(sensor_type: str, values: Dict) -> Optional[float]:
    mapping = {
        "WASTE_BIN": "fillLevel",
        "WATER_PIPE": "pressure",
        "STREET_LIGHT": "brightness",
        "ROAD_CONDITION": "conditionScore",
    }
    key = mapping.get(sensor_type)
    if key and key in values:
        return float(values[key])
    # fallback: first numeric value
    for v in values.values():
        if isinstance(v, (int, float)):
            return float(v)
    return None

def haversine_km(lat1, lon1, lat2, lon2) -> float:
    R = 6371.0
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = math.sin(dlat/2)**2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlon/2)**2
    return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))

def simple_text_similarity(t1: str, t2: str) -> float:
    """Jaccard similarity on word tokens."""
    s1 = set(re.sub(r'[^a-z0-9 ]', '', t1.lower()).split())
    s2 = set(re.sub(r'[^a-z0-9 ]', '', t2.lower()).split())
    if not s1 or not s2:
        return 0.0
    return len(s1 & s2) / len(s1 | s2)

def score_to_priority(score: float) -> str:
    if score >= 0.85:
        return "CRITICAL"
    elif score >= 0.65:
        return "HIGH"
    elif score >= 0.40:
        return "MEDIUM"
    return "LOW"

# ─── Routes ──────────────────────────────────────────────────────────────────
@app.get("/health")
def health():
    return {"status": "OK", "service": "SmartCivic AI Service", "timestamp": datetime.utcnow().isoformat()}

@app.post("/api/anomaly")
def detect_anomaly(req: SensorAnomalyRequest):
    """Detect anomalies in sensor readings using IsolationForest."""
    value = extract_main_value(req.sensorType, req.values)
    
    if value is None:
        return {"anomaly": False, "score": 0.0, "severity": "NORMAL", "message": "No numeric value found"}
    
    # Update history
    key = req.sensorId
    if key not in sensor_history:
        sensor_history[key] = []
    sensor_history[key].append(value)
    if len(sensor_history[key]) > HISTORY_WINDOW:
        sensor_history[key] = sensor_history[key][-HISTORY_WINDOW:]
    
    history = sensor_history[key]
    
    # Need at least 10 readings to make meaningful prediction
    if len(history) < 10:
        # Use pre-trained model on single value
        X = np.array([[value]])
        pred = _iso_forest.predict(X)[0]
        score_raw = -_iso_forest.score_samples(X)[0]
        is_anomaly = pred == -1
    else:
        # Train a fresh model on this sensor's history
        X_train = np.array(history[:-1]).reshape(-1, 1)
        X_test = np.array([[history[-1]]])
        model = IsolationForest(contamination=0.1, random_state=42)
        model.fit(X_train)
        pred = model.predict(X_test)[0]
        score_raw = float(-model.score_samples(X_test)[0])
        is_anomaly = pred == -1
    
    # Normalize score to 0-1
    score = min(1.0, max(0.0, (score_raw - 0.3) / 0.7))
    
    # Also check rule-based thresholds
    rule_anomaly = False
    if req.sensorType == "WASTE_BIN" and req.values.get("fillLevel", 0) >= 90:
        rule_anomaly = True
        score = max(score, 0.9)
    if req.sensorType == "WATER_PIPE" and (req.values.get("leakage") or req.values.get("pressure", 50) < 20):
        rule_anomaly = True
        score = max(score, 0.92)
    if req.sensorType == "STREET_LIGHT" and not req.values.get("powerStatus", True):
        rule_anomaly = True
        score = max(score, 0.7)
    if req.sensorType == "ROAD_CONDITION" and req.values.get("conditionScore", 100) < 30:
        rule_anomaly = True
        score = max(score, 0.85)
    
    final_anomaly = bool(is_anomaly) or rule_anomaly
    severity = "NORMAL"
    if final_anomaly:
        severity = "CRITICAL" if score >= 0.8 else "WARNING"
    
    return {
        "anomaly": final_anomaly,
        "score": round(score, 4),
        "severity": severity,
        "sensorId": req.sensorId,
        "sensorType": req.sensorType,
        "value": value,
        "historyLength": len(history),
    }


@app.post("/api/priority")
def score_priority(req: ComplaintPriorityRequest):
    """Score complaint priority using category, zone, and text analysis."""
    cat_score = CATEGORY_WEIGHTS.get(req.category, 0.4)
    zone_score = ZONE_WEIGHTS.get(req.zone, 0.85)
    
    # Text urgency keywords
    text = (req.title + " " + req.description).lower()
    urgency_keywords = ["urgent", "emergency", "dangerous", "critical", "severe", "flood", "fire",
                        "accident", "leak", "burst", "collapse", "crack", "broken", "hazard",
                        "immediate", "very bad", "worst", "no water", "no power"]
    keyword_hits = sum(1 for kw in urgency_keywords if kw in text)
    text_score = min(1.0, keyword_hits * 0.15)
    
    # Combine scores
    final_score = (cat_score * 0.5) + (zone_score * 0.2) + (text_score * 0.3)
    final_score = round(min(1.0, final_score), 4)
    priority = score_to_priority(final_score)
    
    # Build human-readable reason
    reasons = [f"Category '{req.category}' has base weight {cat_score:.2f}"]
    if zone_score < 0.9:
        reasons.append(f"Zone {req.zone} weight {zone_score:.2f}")
    if keyword_hits > 0:
        reasons.append(f"Urgency keywords detected ({keyword_hits})")
    reason = "; ".join(reasons)
    
    return {
        "priority": priority,
        "score": final_score,
        "reason": reason,
        "complaint_id": req.complaint_id,
        "breakdown": {
            "category_score": cat_score,
            "zone_score": zone_score,
            "text_score": text_score,
        },
    }


@app.post("/api/duplicate")
def check_duplicate(req: DuplicateCheckRequest):
    """Detect duplicate complaints using geo-proximity, category, and text similarity."""
    TIME_WINDOW_HOURS = 48
    GEO_THRESHOLD_KM = 0.5
    TEXT_THRESHOLD = 0.35
    
    now = datetime.utcnow()
    
    for stored in complaint_store:
        # Must be same category
        if stored["category"] != req.category:
            continue
        
        # Within time window
        stored_time = datetime.fromisoformat(stored["timestamp"])
        if (now - stored_time).total_seconds() > TIME_WINDOW_HOURS * 3600:
            continue
        
        # Geographic proximity
        dist_km = haversine_km(req.latitude, req.longitude, stored["latitude"], stored["longitude"])
        if dist_km > GEO_THRESHOLD_KM:
            continue
        
        # Text similarity
        combined_new = req.title + " " + req.description
        combined_old = stored["title"] + " " + stored["description"]
        sim = simple_text_similarity(combined_new, combined_old)
        
        if sim >= TEXT_THRESHOLD:
            return {
                "isDuplicate": True,
                "originalId": stored["complaint_id"],
                "similarity": round(sim, 3),
                "distanceKm": round(dist_km, 3),
                "message": f"Similar complaint found within {dist_km:.2f} km with {sim:.0%} text similarity",
            }
    
    # Store this complaint for future checks
    complaint_store.append({
        "complaint_id": req.complaint_id,
        "title": req.title,
        "description": req.description,
        "category": req.category,
        "latitude": req.latitude,
        "longitude": req.longitude,
        "timestamp": now.isoformat(),
    })
    # Keep store from growing unbounded
    if len(complaint_store) > 500:
        complaint_store.pop(0)
    
    return {"isDuplicate": False, "message": "No duplicate detected"}


@app.get("/api/recommendations")
def get_recommendations():
    """Generate predictive maintenance recommendations from sensor history."""
    recommendations = []
    
    for sensor_id, history in sensor_history.items():
        if len(history) < 5:
            continue
        
        avg = sum(history) / len(history)
        recent = history[-5:]
        recent_avg = sum(recent) / len(recent)
        
        # Infer sensor type from ID prefix
        if sensor_id.startswith("BIN"):
            if recent_avg >= 80:
                urgency = "within 2 hours" if recent_avg >= 90 else "within 6 hours"
                recommendations.append({
                    "sensorId": sensor_id,
                    "type": "WASTE_BIN",
                    "severity": "HIGH" if recent_avg >= 90 else "MEDIUM",
                    "message": f"Waste bin {sensor_id} has avg fill level {recent_avg:.1f}% in recent readings. Recommend collection {urgency}.",
                    "metric": "fillLevel",
                    "value": round(recent_avg, 1),
                    "threshold": 80,
                    "generatedAt": datetime.utcnow().isoformat(),
                })
        
        elif sensor_id.startswith("WP"):
            if recent_avg < 35:
                recommendations.append({
                    "sensorId": sensor_id,
                    "type": "WATER_PIPE",
                    "severity": "HIGH" if recent_avg < 25 else "MEDIUM",
                    "message": f"Water sensor {sensor_id} shows repeated low pressure readings (avg {recent_avg:.1f} PSI). Recommend inspection.",
                    "metric": "pressure",
                    "value": round(recent_avg, 1),
                    "threshold": 35,
                    "generatedAt": datetime.utcnow().isoformat(),
                })
        
        elif sensor_id.startswith("RD"):
            if recent_avg < 50:
                recommendations.append({
                    "sensorId": sensor_id,
                    "type": "ROAD_CONDITION",
                    "severity": "HIGH" if recent_avg < 35 else "MEDIUM",
                    "message": f"Road sensor {sensor_id} shows degrading condition score (avg {recent_avg:.1f}/100). Schedule road maintenance.",
                    "metric": "conditionScore",
                    "value": round(recent_avg, 1),
                    "threshold": 50,
                    "generatedAt": datetime.utcnow().isoformat(),
                })
        
        elif sensor_id.startswith("SL"):
            anomaly_count = sum(1 for v in recent if v < 30)
            if anomaly_count >= 2:
                recommendations.append({
                    "sensorId": sensor_id,
                    "type": "STREET_LIGHT",
                    "severity": "MEDIUM",
                    "message": f"Street light {sensor_id} has had {anomaly_count}/5 recent low-brightness readings. Inspect for fault.",
                    "metric": "brightness",
                    "value": round(recent_avg, 1),
                    "threshold": 30,
                    "generatedAt": datetime.utcnow().isoformat(),
                })
    
    # Add static recommendations if sensor history is empty (fresh start)
    if not recommendations:
        recommendations = [
            {
                "sensorId": "BIN-004",
                "type": "WASTE_BIN",
                "severity": "HIGH",
                "message": "Waste bin BIN-004 has repeatedly exceeded 85% capacity. Recommend collection within 6 hours.",
                "metric": "fillLevel",
                "value": 88.5,
                "threshold": 80,
                "generatedAt": datetime.utcnow().isoformat(),
            },
            {
                "sensorId": "WP-003",
                "type": "WATER_PIPE",
                "severity": "MEDIUM",
                "message": "Water sensor WP-003 shows repeated pressure anomalies. Recommend inspection.",
                "metric": "pressure",
                "value": 28.3,
                "threshold": 35,
                "generatedAt": datetime.utcnow().isoformat(),
            },
        ]
    
    return {
        "recommendations": recommendations,
        "count": len(recommendations),
        "generatedAt": datetime.utcnow().isoformat(),
        "note": "AI-assisted recommendations — not guaranteed predictions. Please verify on-site.",
    }


if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("AI_PORT", 8000))
    print(f"\n{'='*50}")
    print(f"  SmartCivic AI Service starting on port {port}")
    print(f"{'='*50}\n")
    uvicorn.run("app:app", host="0.0.0.0", port=port, reload=True)
