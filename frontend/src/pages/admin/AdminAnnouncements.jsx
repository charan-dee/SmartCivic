import { useEffect, useState } from 'react';
import DashboardLayout from '../../layouts/DashboardLayout';
import { adminService } from '../../services';
import { Spinner, EmptyState, Modal, formatDate } from '../../components/ui';
import toast from 'react-hot-toast';

export default function AdminAnnouncements() {
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    title: '',
    content: '',
    type: 'INFO',
    zones: [],
    expiresAt: '',
  });

  const zonesList = ['North Zone', 'South Zone', 'East Zone', 'West Zone', 'Central Zone'];

  const fetchAnnouncements = async () => {
    try {
      setLoading(true);
      const res = await adminService.getAnnouncements();
      if (res.data?.announcements) setAnnouncements(res.data.announcements);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load announcements');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnnouncements();
  }, []);

  const handleZoneToggle = (zone) => {
    setForm(prev => {
      const exists = prev.zones.includes(zone);
      return {
        ...prev,
        zones: exists ? prev.zones.filter(z => z !== zone) : [...prev.zones, zone],
      };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      await adminService.createAnnouncement(form);
      toast.success('Public announcement broadcast successfully!');
      setShowModal(false);
      setForm({ title: '', content: '', type: 'INFO', zones: [], expiresAt: '' });
      fetchAnnouncements();
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || 'Failed to create announcement');
    } finally {
      setSubmitting(false);
    }
  };

  const getTypeBadge = (type) => {
    switch (type) {
      case 'EMERGENCY':
        return <span className="badge badge-rejected">🚨 Emergency</span>;
      case 'WARNING':
        return <span className="badge badge-submitted">⚠️ Warning</span>;
      case 'MAINTENANCE':
        return <span className="badge badge-assigned">🔧 Maintenance</span>;
      default:
        return <span className="badge badge-resolved">ℹ️ Info</span>;
    }
  };

  return (
    <DashboardLayout title="Public Announcements & Alerts">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <h2 style={{ fontSize: '1.4rem', fontWeight: 600 }}>City Broadcast Announcements</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>
            Publish citizen notices, infrastructure maintenance warnings, and emergency bulletins
          </p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowModal(true)}>
          📢 New Broadcast
        </button>
      </div>

      {loading ? (
        <Spinner />
      ) : announcements.length === 0 ? (
        <EmptyState icon="📢" title="No active announcements" subtitle="Click 'New Broadcast' to create one" />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {announcements.map((ann) => (
            <div key={ann._id} className="card" style={{ borderLeft: '4px solid var(--primary)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
                    {getTypeBadge(ann.type)}
                    <h3 style={{ fontSize: '1.1rem', fontWeight: 600, margin: 0 }}>{ann.title}</h3>
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    Published by {ann.createdBy?.name || 'Administrator'} • {formatDate(ann.createdAt)}
                    {ann.expiresAt && ` • Expires: ${formatDate(ann.expiresAt)}`}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                  {ann.zones && ann.zones.length > 0 ? (
                    ann.zones.map(z => (
                      <span key={z} className="badge" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
                        {z}
                      </span>
                    ))
                  ) : (
                    <span className="badge badge-resolved">All City Zones</span>
                  )}
                </div>
              </div>

              <p style={{ fontSize: '0.9rem', lineHeight: 1.6, margin: 0, whiteSpace: 'pre-wrap' }}>
                {ann.content}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Broadcast Modal */}
      <Modal open={showModal} onClose={() => setShowModal(false)} title="Broadcast City Announcement">
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Announcement Title</label>
            <input
              type="text"
              className="form-control"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Water Pipeline Maintenance in Zone B"
            />
          </div>

          <div className="form-group">
            <label className="form-label">Category / Urgency</label>
            <select
              className="form-control"
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value })}
            >
              <option value="INFO">General Information</option>
              <option value="MAINTENANCE">Scheduled Maintenance</option>
              <option value="WARNING">Advisory / Warning</option>
              <option value="EMERGENCY">Urgent Emergency Bulletin</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Target Zones (leave empty for city-wide broadcast)</label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {zonesList.map(zone => (
                <button
                  key={zone}
                  type="button"
                  onClick={() => handleZoneToggle(zone)}
                  className={`btn btn-sm ${form.zones.includes(zone) ? 'btn-primary' : 'btn-secondary'}`}
                >
                  {zone} {form.zones.includes(zone) ? '✓' : '+'}
                </button>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Announcement Message</label>
            <textarea
              className="form-control"
              rows={4}
              required
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
              placeholder="Provide clear details and instructions for citizens..."
            />
          </div>

          <div className="form-group">
            <label className="form-label">Expiration Date (Optional)</label>
            <input
              type="date"
              className="form-control"
              value={form.expiresAt}
              onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 20 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Broadcasting...' : 'Publish Announcement'}
            </button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
