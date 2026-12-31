import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import DashboardLayout from '../../layouts/DashboardLayout';
import { officerService, complaintService } from '../../services';
import { StatusBadge, PriorityBadge, Spinner, formatDate, categoryIcon } from '../../components/ui';
import toast from 'react-hot-toast';
import 'leaflet/dist/leaflet.css';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export default function OfficerComplaintDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [complaint, setComplaint] = useState(null);
  const [loading, setLoading] = useState(true);
  const [statusForm, setStatusForm] = useState({ status: '', resolutionNotes: '' });
  const [evidenceFiles, setEvidenceFiles] = useState([]);
  const [updating, setUpdating] = useState(false);
  const [uploading, setUploading] = useState(false);

  const reload = async () => {
    const { data } = await complaintService.getById(id);
    setComplaint(data.complaint);
    setStatusForm({ status: data.complaint.status, resolutionNotes: data.complaint.resolutionNotes || '' });
  };

  useEffect(() => {
    reload().catch(() => navigate('/officer/complaints')).finally(() => setLoading(false));
  }, [id]);

  const handleStatusUpdate = async (e) => {
    e.preventDefault();
    setUpdating(true);
    try {
      await officerService.updateStatus(id, { status: statusForm.status, resolutionNotes: statusForm.resolutionNotes });
      toast.success(`Status updated to ${statusForm.status}`);
      await reload();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Update failed');
    } finally { setUpdating(false); }
  };

  const handleEvidenceUpload = async (e) => {
    e.preventDefault();
    if (!evidenceFiles.length) { toast.error('Select at least one photo'); return; }
    const fd = new FormData();
    evidenceFiles.forEach(f => fd.append('photos', f));
    setUploading(true);
    try {
      await officerService.uploadEvidence(id, fd);
      toast.success('Evidence uploaded!');
      setEvidenceFiles([]);
      await reload();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Upload failed');
    } finally { setUploading(false); }
  };

  if (loading) return <DashboardLayout title="Complaint"><Spinner /></DashboardLayout>;
  if (!complaint) return null;

  return (
    <DashboardLayout title="Manage Complaint">
      <div className="page-header">
        <div>
          <h1>{categoryIcon(complaint.category)} {complaint.title}</h1>
          <p className="text-muted text-small">{complaint.complaintId} · Reported by {complaint.citizenId?.name} on {formatDate(complaint.createdAt)}</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <PriorityBadge priority={complaint.priority} />
          <StatusBadge status={complaint.status} />
        </div>
      </div>

      <div className="grid-2">
        <div>
          <div className="card" style={{ marginBottom: 20 }}>
            <h3 className="card-title" style={{ marginBottom: 12 }}>Description</h3>
            <p style={{ color: 'var(--text-muted)', lineHeight: 1.7 }}>{complaint.description}</p>
            <div style={{ marginTop: 12, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {[['Zone', complaint.zone], ['Location', complaint.location || '—'], ['Category', complaint.category], ['AI Priority Reason', complaint.priorityReason || '—']].map(([k, v]) => (
                <div key={k} style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 12px', fontSize: '0.8rem' }}>
                  <strong>{k}:</strong> {v}
                </div>
              ))}
            </div>
          </div>

          {complaint.photos?.length > 0 && (
            <div className="card" style={{ marginBottom: 20 }}>
              <h3 className="card-title" style={{ marginBottom: 12 }}>📷 Citizen Photos</h3>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {complaint.photos.map((p, i) => (
                  <img key={i} src={`${API_URL}${p}`} alt={`Photo ${i+1}`} style={{ width: 150, height: 110, objectFit: 'cover', borderRadius: 8 }} />
                ))}
              </div>
            </div>
          )}

          <div className="card" style={{ marginBottom: 20 }}>
            <h3 className="card-title" style={{ marginBottom: 16 }}>🔄 Update Status</h3>
            <form onSubmit={handleStatusUpdate}>
              <div className="form-group">
                <label className="form-label">New Status</label>
                <select className="form-select" value={statusForm.status}
                  onChange={e => setStatusForm(p => ({ ...p, status: e.target.value }))}>
                  <option value="ASSIGNED">ASSIGNED</option>
                  <option value="IN_PROGRESS">IN_PROGRESS</option>
                  <option value="RESOLVED">RESOLVED</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Resolution Notes</label>
                <textarea className="form-textarea" placeholder="Describe actions taken..."
                  value={statusForm.resolutionNotes}
                  onChange={e => setStatusForm(p => ({ ...p, resolutionNotes: e.target.value }))} />
              </div>
              <button type="submit" className="btn btn-primary" disabled={updating}>
                {updating ? 'Updating...' : 'Update Status'}
              </button>
            </form>
          </div>

          <div className="card">
            <h3 className="card-title" style={{ marginBottom: 16 }}>📸 Upload Evidence Photos</h3>
            <form onSubmit={handleEvidenceUpload}>
              <div className="form-group">
                <input className="form-input" type="file" multiple accept="image/*" style={{ padding: 6 }}
                  onChange={e => setEvidenceFiles(Array.from(e.target.files))} />
              </div>
              <button type="submit" className="btn btn-success" disabled={uploading}>
                {uploading ? 'Uploading...' : '📤 Upload Evidence'}
              </button>
            </form>
            {complaint.resolutionPhotos?.length > 0 && (
              <div style={{ marginTop: 16 }}>
                <p className="text-small text-muted" style={{ marginBottom: 8 }}>Previously uploaded:</p>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {complaint.resolutionPhotos.map((p, i) => (
                    <img key={i} src={`${API_URL}${p}`} alt={`Evidence ${i+1}`} style={{ width: 120, height: 90, objectFit: 'cover', borderRadius: 8 }} />
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div>
          <div className="card">
            <h3 className="card-title" style={{ marginBottom: 12 }}>📍 Location</h3>
            <div style={{ height: 300, borderRadius: 10, overflow: 'hidden' }}>
              <MapContainer center={[complaint.latitude, complaint.longitude]} zoom={15} style={{ height: '100%', width: '100%' }}>
                <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="&copy; OpenStreetMap" />
                <Marker position={[complaint.latitude, complaint.longitude]}>
                  <Popup>{complaint.complaintId}</Popup>
                </Marker>
              </MapContainer>
            </div>
            <p style={{ marginTop: 8, fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              📌 {complaint.latitude.toFixed(4)}, {complaint.longitude.toFixed(4)} · {complaint.zone}
            </p>
          </div>

          <div className="card" style={{ marginTop: 20 }}>
            <h3 className="card-title" style={{ marginBottom: 12 }}>Timeline</h3>
            {[
              { icon: '📤', label: 'Submitted', date: complaint.createdAt },
              { icon: '👤', label: 'Assigned', date: complaint.assignedAt },
              { icon: '✅', label: 'Resolved', date: complaint.resolvedAt },
            ].filter(t => t.date).map(t => (
              <div key={t.label} style={{ display: 'flex', gap: 12, marginBottom: 12 }}>
                <span style={{ fontSize: '1.2rem' }}>{t.icon}</span>
                <div>
                  <p style={{ fontWeight: 500, fontSize: '0.9rem' }}>{t.label}</p>
                  <p className="text-muted text-small">{formatDate(t.date)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
