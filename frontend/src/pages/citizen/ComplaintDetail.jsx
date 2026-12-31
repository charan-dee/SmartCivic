import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import DashboardLayout from '../../layouts/DashboardLayout';
import { complaintService } from '../../services';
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

export default function ComplaintDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [complaint, setComplaint] = useState(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState({ rating: 5, comment: '' });
  const [submittingFeedback, setSubmittingFeedback] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const { data } = await complaintService.getById(id);
        setComplaint(data.complaint);
      } catch (e) {
        toast.error('Complaint not found');
        navigate('/citizen/complaints');
      } finally { setLoading(false); }
    };
    load();
  }, [id]);

  const handleFeedback = async (e) => {
    e.preventDefault();
    setSubmittingFeedback(true);
    try {
      await complaintService.submitFeedback(id, feedback);
      toast.success('Feedback submitted!');
      const { data } = await complaintService.getById(id);
      setComplaint(data.complaint);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit feedback');
    } finally { setSubmittingFeedback(false); }
  };

  if (loading) return <DashboardLayout title="Complaint Details"><Spinner /></DashboardLayout>;
  if (!complaint) return null;

  return (
    <DashboardLayout title="Complaint Details">
      <div className="page-header">
        <div>
          <h1>{categoryIcon(complaint.category)} {complaint.title}</h1>
          <p className="text-muted text-small">{complaint.complaintId} · Submitted {formatDate(complaint.createdAt)}</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <StatusBadge status={complaint.status} />
          <PriorityBadge priority={complaint.priority} />
        </div>
      </div>

      {complaint.isDuplicate && (
        <div className="alert alert-warning">
          ⚠️ This complaint was flagged as similar to <strong>{complaint.duplicateOf?.complaintId}</strong>. It is still being tracked.
        </div>
      )}

      <div className="grid-2">
        <div>
          <div className="card" style={{ marginBottom: 20 }}>
            <h3 className="card-title" style={{ marginBottom: 16 }}>Complaint Details</h3>
            <table style={{ width: '100%', fontSize: '0.875rem' }}>
              <tbody>
                {[
                  ['Category', complaint.category],
                  ['Zone', complaint.zone],
                  ['Location', complaint.location || '—'],
                  ['Priority', <PriorityBadge priority={complaint.priority} />],
                  ['Status', <StatusBadge status={complaint.status} />],
                  ['AI Score', complaint.aiPriorityScore ? `${(complaint.aiPriorityScore * 100).toFixed(0)}%` : '—'],
                  ['Priority Reason', complaint.priorityReason || '—'],
                  ['Assigned Officer', complaint.assignedOfficerId?.name || 'Not yet assigned'],
                  ['Assigned Date', formatDate(complaint.assignedAt)],
                  ['Resolved Date', formatDate(complaint.resolvedAt)],
                ].map(([k, v]) => (
                  <tr key={k} style={{ borderBottom: '1px solid var(--border)' }}>
                    <td style={{ padding: '8px 0', color: 'var(--text-muted)', width: '40%' }}>{k}</td>
                    <td style={{ padding: '8px 0' }}>{v}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="card" style={{ marginBottom: 20 }}>
            <h3 className="card-title" style={{ marginBottom: 12 }}>Description</h3>
            <p style={{ color: 'var(--text-muted)', lineHeight: 1.7 }}>{complaint.description}</p>
          </div>

          {complaint.resolutionNotes && (
            <div className="card" style={{ marginBottom: 20, background: 'rgba(16,185,129,0.05)', border: '1px solid rgba(16,185,129,0.2)' }}>
              <h3 className="card-title" style={{ marginBottom: 12, color: 'var(--success)' }}>✅ Resolution Notes</h3>
              <p style={{ color: 'var(--text-muted)' }}>{complaint.resolutionNotes}</p>
              {complaint.resolutionPhotos?.length > 0 && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
                  {complaint.resolutionPhotos.map((p, i) => (
                    <img key={i} src={`${API_URL}${p}`} alt="Resolution" style={{ width: 100, height: 80, objectFit: 'cover', borderRadius: 8 }} />
                  ))}
                </div>
              )}
            </div>
          )}

          {complaint.status === 'RESOLVED' && !complaint.feedback?.rating && (
            <div className="card">
              <h3 className="card-title" style={{ marginBottom: 16 }}>⭐ Rate this Resolution</h3>
              <form onSubmit={handleFeedback}>
                <div className="form-group">
                  <label className="form-label">Rating (1–5 stars)</label>
                  <div style={{ display: 'flex', gap: 8 }}>
                    {[1,2,3,4,5].map(n => (
                      <button key={n} type="button"
                        style={{ fontSize: '1.5rem', background: 'none', border: 'none', cursor: 'pointer', opacity: feedback.rating >= n ? 1 : 0.3 }}
                        onClick={() => setFeedback(p => ({ ...p, rating: n }))}>⭐</button>
                    ))}
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Comment (optional)</label>
                  <textarea className="form-textarea" placeholder="Share your experience..."
                    value={feedback.comment} onChange={e => setFeedback(p => ({ ...p, comment: e.target.value }))} />
                </div>
                <button type="submit" className="btn btn-primary" disabled={submittingFeedback}>
                  {submittingFeedback ? 'Submitting...' : 'Submit Feedback'}
                </button>
              </form>
            </div>
          )}

          {complaint.feedback?.rating && (
            <div className="card" style={{ background: 'rgba(59,130,246,0.05)', border: '1px solid rgba(59,130,246,0.2)' }}>
              <h3 className="card-title">Your Feedback</h3>
              <p>{'⭐'.repeat(complaint.feedback.rating)} ({complaint.feedback.rating}/5)</p>
              {complaint.feedback.comment && <p className="text-muted" style={{ marginTop: 8 }}>{complaint.feedback.comment}</p>}
            </div>
          )}
        </div>

        <div>
          {complaint.photos?.length > 0 && (
            <div className="card" style={{ marginBottom: 20 }}>
              <h3 className="card-title" style={{ marginBottom: 12 }}>📷 Evidence Photos</h3>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {complaint.photos.map((p, i) => (
                  <img key={i} src={`${API_URL}${p}`} alt={`Photo ${i+1}`}
                    style={{ width: '100%', maxWidth: 200, height: 150, objectFit: 'cover', borderRadius: 8 }} />
                ))}
              </div>
            </div>
          )}

          <div className="card">
            <h3 className="card-title" style={{ marginBottom: 12 }}>📍 Location</h3>
            <div className="map-container">
              <MapContainer center={[complaint.latitude, complaint.longitude]} zoom={15} style={{ height: '100%', width: '100%' }}>
                <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="&copy; OpenStreetMap" />
                <Marker position={[complaint.latitude, complaint.longitude]}>
                  <Popup>
                    <strong>{complaint.complaintId}</strong><br />
                    {complaint.category}<br />
                    <StatusBadge status={complaint.status} />
                  </Popup>
                </Marker>
              </MapContainer>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
