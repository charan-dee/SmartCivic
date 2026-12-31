import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import DashboardLayout from '../../layouts/DashboardLayout';
import { complaintService, adminService } from '../../services';
import { StatusBadge, PriorityBadge, Spinner, Modal, formatDate, categoryIcon } from '../../components/ui';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import toast from 'react-hot-toast';
import 'leaflet/dist/leaflet.css';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export default function AdminComplaintDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [complaint, setComplaint] = useState(null);
  const [officers, setOfficers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [assignModal, setAssignModal] = useState(false);
  const [selectedOfficer, setSelectedOfficer] = useState('');
  const [assigning, setAssigning] = useState(false);

  const reload = async () => {
    const [cRes, oRes] = await Promise.all([
      complaintService.getById(id),
      adminService.getUsers({ role: 'officer', active: true }),
    ]);
    setComplaint(cRes.data.complaint);
    setOfficers(oRes.data.users);
  };

  useEffect(() => {
    reload().catch(() => navigate('/admin/complaints')).finally(() => setLoading(false));
  }, [id]);

  const handleAssign = async () => {
    if (!selectedOfficer) return;
    setAssigning(true);
    try {
      const fn = complaint.assignedOfficerId ? adminService.reassignComplaint : adminService.assignComplaint;
      await fn(id, { officerId: selectedOfficer });
      toast.success('Complaint assigned!');
      setAssignModal(false);
      reload();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
    finally { setAssigning(false); }
  };

  if (loading) return <DashboardLayout title="Complaint"><Spinner /></DashboardLayout>;
  if (!complaint) return null;

  return (
    <DashboardLayout title="Complaint Detail">
      <div className="page-header">
        <div>
          <h1>{categoryIcon(complaint.category)} {complaint.title}</h1>
          <p className="text-muted text-small">{complaint.complaintId} · {complaint.zone} · {formatDate(complaint.createdAt)}</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <PriorityBadge priority={complaint.priority} />
          <StatusBadge status={complaint.status} />
          <button className="btn btn-primary" onClick={() => { setAssignModal(true); setSelectedOfficer(complaint.assignedOfficerId?._id || ''); }}>
            {complaint.assignedOfficerId ? '🔄 Reassign' : '👤 Assign Officer'}
          </button>
        </div>
      </div>

      {complaint.isDuplicate && (
        <div className="alert alert-warning">⚠️ Flagged as duplicate of <strong>{complaint.duplicateOf?.complaintId}</strong></div>
      )}

      <div className="grid-2">
        <div>
          <div className="card" style={{ marginBottom: 20 }}>
            <h3 className="card-title" style={{ marginBottom: 16 }}>Complaint Info</h3>
            <table style={{ width: '100%', fontSize: '0.875rem' }}>
              <tbody>
                {[
                  ['Citizen', complaint.citizenId?.name + ' (' + complaint.citizenId?.email + ')'],
                  ['Officer', complaint.assignedOfficerId?.name || 'Not assigned'],
                  ['Category', complaint.category],
                  ['Zone', complaint.zone],
                  ['Priority', <PriorityBadge priority={complaint.priority} />],
                  ['AI Score', complaint.aiPriorityScore ? `${(complaint.aiPriorityScore * 100).toFixed(0)}%` : '—'],
                  ['Priority Reason', complaint.priorityReason || '—'],
                  ['Status', <StatusBadge status={complaint.status} />],
                  ['Created', formatDate(complaint.createdAt)],
                  ['Assigned', formatDate(complaint.assignedAt)],
                  ['Resolved', formatDate(complaint.resolvedAt)],
                ].map(([k, v]) => (
                  <tr key={k} style={{ borderBottom: '1px solid var(--border)' }}>
                    <td style={{ padding: '8px 0', color: 'var(--text-muted)', width: '38%' }}>{k}</td>
                    <td style={{ padding: '8px 0' }}>{v}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="card" style={{ marginBottom: 20 }}>
            <h3 className="card-title" style={{ marginBottom: 10 }}>Description</h3>
            <p style={{ color: 'var(--text-muted)', lineHeight: 1.7 }}>{complaint.description}</p>
          </div>

          {complaint.resolutionNotes && (
            <div className="card" style={{ marginBottom: 20 }}>
              <h3 className="card-title" style={{ marginBottom: 10, color: 'var(--success)' }}>✅ Resolution Notes</h3>
              <p style={{ color: 'var(--text-muted)' }}>{complaint.resolutionNotes}</p>
            </div>
          )}

          {complaint.feedback?.rating && (
            <div className="card">
              <h3 className="card-title" style={{ marginBottom: 8 }}>⭐ Citizen Feedback</h3>
              <p>{'⭐'.repeat(complaint.feedback.rating)} {complaint.feedback.rating}/5</p>
              {complaint.feedback.comment && <p className="text-muted" style={{ marginTop: 6 }}>{complaint.feedback.comment}</p>}
            </div>
          )}
        </div>

        <div>
          <div className="card" style={{ marginBottom: 20 }}>
            <h3 className="card-title" style={{ marginBottom: 12 }}>📍 Location</h3>
            <div style={{ height: 280, borderRadius: 10, overflow: 'hidden' }}>
              <MapContainer center={[complaint.latitude, complaint.longitude]} zoom={15} style={{ height: '100%', width: '100%' }}>
                <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="&copy; OpenStreetMap" />
                <Marker position={[complaint.latitude, complaint.longitude]}>
                  <Popup>{complaint.complaintId}</Popup>
                </Marker>
              </MapContainer>
            </div>
          </div>

          {complaint.photos?.length > 0 && (
            <div className="card" style={{ marginBottom: 20 }}>
              <h3 className="card-title" style={{ marginBottom: 10 }}>📷 Photos</h3>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {complaint.photos.map((p, i) => <img key={i} src={`${API_URL}${p}`} alt="" style={{ width: 110, height: 85, objectFit: 'cover', borderRadius: 8 }} />)}
              </div>
            </div>
          )}

          {complaint.resolutionPhotos?.length > 0 && (
            <div className="card">
              <h3 className="card-title" style={{ marginBottom: 10 }}>🔧 Resolution Photos</h3>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {complaint.resolutionPhotos.map((p, i) => <img key={i} src={`${API_URL}${p}`} alt="" style={{ width: 110, height: 85, objectFit: 'cover', borderRadius: 8 }} />)}
              </div>
            </div>
          )}
        </div>
      </div>

      <Modal open={assignModal} onClose={() => setAssignModal(false)} title="Assign/Reassign Officer">
        <div className="form-group">
          <label className="form-label">Select Field Officer</label>
          <select className="form-select" value={selectedOfficer} onChange={e => setSelectedOfficer(e.target.value)}>
            <option value="">— Select —</option>
            {officers.map(o => <option key={o._id} value={o._id}>{o.name} ({o.zone || 'N/A'})</option>)}
          </select>
        </div>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 16 }}>
          <button className="btn btn-secondary" onClick={() => setAssignModal(false)}>Cancel</button>
          <button className="btn btn-primary" onClick={handleAssign} disabled={assigning}>{assigning ? 'Assigning...' : 'Assign'}</button>
        </div>
      </Modal>
    </DashboardLayout>
  );
}
