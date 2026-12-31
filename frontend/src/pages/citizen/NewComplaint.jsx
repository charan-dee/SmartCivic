import { useEffect, useState, useRef } from 'react';
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '../../layouts/DashboardLayout';
import { complaintService } from '../../services';
import toast from 'react-hot-toast';
import 'leaflet/dist/leaflet.css';

// Fix leaflet default icons
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

const categories = ['Street Light', 'Garbage / Waste', 'Water Leakage / Water Supply', 'Road / Pothole', 'Other'];
const priorities = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

const DEFAULT_LAT = 12.9716;
const DEFAULT_LNG = 77.5946;

function LocationPicker({ onSelect }) {
  useMapEvents({
    click(e) { onSelect(e.latlng.lat, e.latlng.lng); },
  });
  return null;
}

export default function NewComplaint() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    title: '', description: '', category: categories[0], priority: 'MEDIUM',
    location: '', latitude: DEFAULT_LAT, longitude: DEFAULT_LNG,
  });
  const [photos, setPhotos] = useState([]);
  const [markerPos, setMarkerPos] = useState([DEFAULT_LAT, DEFAULT_LNG]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleMapClick = (lat, lng) => {
    setMarkerPos([lat, lng]);
    setForm(p => ({ ...p, latitude: lat, longitude: lng }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const fd = new FormData();
    Object.entries(form).forEach(([k, v]) => fd.append(k, v));
    photos.forEach(f => fd.append('photos', f));

    setSubmitting(true);
    try {
      const { data } = await complaintService.create(fd);
      toast.success(`Complaint ${data.complaint.complaintId} submitted successfully!`);
      navigate(`/citizen/complaints/${data.complaint._id}`);
    } catch (err) {
      setError(err.response?.data?.message || 'Submission failed. Try again.');
    } finally { setSubmitting(false); }
  };

  return (
    <DashboardLayout title="Report an Issue">
      <div className="page-header">
        <h1>📝 Report an Issue</h1>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <form onSubmit={handleSubmit}>
        <div className="grid-2" style={{ marginBottom: 24 }}>
          <div>
            <div className="card">
              <h3 className="card-title" style={{ marginBottom: 16 }}>Issue Details</h3>

              <div className="form-group">
                <label className="form-label">Title *</label>
                <input className="form-input" placeholder="Brief title of the issue" value={form.title}
                  onChange={e => setForm(p => ({ ...p, title: e.target.value }))} required maxLength={100} />
              </div>

              <div className="form-group">
                <label className="form-label">Category *</label>
                <select className="form-select" value={form.category}
                  onChange={e => setForm(p => ({ ...p, category: e.target.value }))}>
                  {categories.map(c => <option key={c}>{c}</option>)}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Description *</label>
                <textarea className="form-textarea" placeholder="Describe the issue in detail..." value={form.description}
                  onChange={e => setForm(p => ({ ...p, description: e.target.value }))} required minLength={20} />
              </div>

              <div className="form-group">
                <label className="form-label">Priority</label>
                <select className="form-select" value={form.priority}
                  onChange={e => setForm(p => ({ ...p, priority: e.target.value }))}>
                  {priorities.map(p => <option key={p}>{p}</option>)}
                </select>
                <small className="text-muted text-small">AI will also automatically score the priority</small>
              </div>

              <div className="form-group">
                <label className="form-label">Location Description</label>
                <input className="form-input" placeholder="e.g. Near Main Street bus stop, Zone A"
                  value={form.location} onChange={e => setForm(p => ({ ...p, location: e.target.value }))} />
              </div>

              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Latitude</label>
                  <input className="form-input" type="number" step="0.0001" value={form.latitude.toFixed(4)}
                    onChange={e => { const v = parseFloat(e.target.value); setForm(p => ({ ...p, latitude: v })); setMarkerPos([v, form.longitude]); }} />
                </div>
                <div className="form-group">
                  <label className="form-label">Longitude</label>
                  <input className="form-input" type="number" step="0.0001" value={form.longitude.toFixed(4)}
                    onChange={e => { const v = parseFloat(e.target.value); setForm(p => ({ ...p, longitude: v })); setMarkerPos([form.latitude, v]); }} />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Photos (optional, max 5)</label>
                <input className="form-input" type="file" multiple accept="image/*" style={{ padding: '6px' }}
                  onChange={e => setPhotos(Array.from(e.target.files).slice(0, 5))} />
                {photos.length > 0 && (
                  <small className="text-muted text-small">{photos.length} photo(s) selected</small>
                )}
              </div>
            </div>
          </div>

          <div>
            <div className="card" style={{ marginBottom: 16 }}>
              <h3 className="card-title" style={{ marginBottom: 12 }}>📍 Select Location on Map</h3>
              <p className="text-muted text-small" style={{ marginBottom: 12 }}>Click on the map to pin the exact location</p>
              <div className="map-container">
                <MapContainer center={[DEFAULT_LAT, DEFAULT_LNG]} zoom={13} style={{ height: '100%', width: '100%' }}>
                  <TileLayer
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    attribution='&copy; OpenStreetMap'
                  />
                  <LocationPicker onSelect={handleMapClick} />
                  <Marker position={markerPos} />
                </MapContainer>
              </div>
              <div style={{ marginTop: 8, fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                📌 Selected: {markerPos[0].toFixed(4)}, {markerPos[1].toFixed(4)}
              </div>
            </div>

            <div className="card" style={{ background: 'rgba(59,130,246,0.05)', border: '1px solid rgba(59,130,246,0.2)' }}>
              <p style={{ fontSize: '0.85rem', color: 'var(--primary-light)' }}>
                🤖 <strong>AI Priority Scoring:</strong> After submission, our AI system will automatically analyze your complaint and assign an appropriate priority based on category, zone, and urgency keywords.
              </p>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 12 }}>
          <button type="submit" className="btn btn-primary btn-lg" disabled={submitting}>
            {submitting ? '⏳ Submitting...' : '🚀 Submit Complaint'}
          </button>
          <button type="button" className="btn btn-secondary btn-lg" onClick={() => navigate('/citizen/complaints')}>
            Cancel
          </button>
        </div>
      </form>
    </DashboardLayout>
  );
}
