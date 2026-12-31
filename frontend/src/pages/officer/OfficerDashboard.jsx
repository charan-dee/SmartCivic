import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import DashboardLayout from '../../layouts/DashboardLayout';
import { officerService } from '../../services';
import { StatusBadge, PriorityBadge, Spinner, EmptyState, formatDate, categoryIcon } from '../../components/ui';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import { useSocket } from '../../hooks/useSocket';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import 'leaflet/dist/leaflet.css';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

export default function OfficerDashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [complaints, setComplaints] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const { lastAlert, lastComplaintUpdate } = useSocket([`officer_${user?._id}`]);

  useEffect(() => {
    const load = async () => {
      try {
        const [statsRes, complaintsRes, alertsRes] = await Promise.all([
          officerService.getStats(),
          officerService.getComplaints(),
          officerService.getAlerts(),
        ]);
        setStats(statsRes.data.stats);
        setComplaints(complaintsRes.data.complaints);
        setAlerts(alertsRes.data.alerts);
      } catch (e) { console.error(e); }
      finally { setLoading(false); }
    };
    load();
  }, []);

  useEffect(() => {
    if (lastAlert) { setAlerts(prev => [lastAlert, ...prev.slice(0, 9)]); toast.error(`🚨 Sensor Alert: ${lastAlert.message}`); }
  }, [lastAlert]);

  useEffect(() => {
    if (lastComplaintUpdate) toast.info('📋 Complaint updated'); 
  }, [lastComplaintUpdate]);

  const center = complaints.length > 0 ? [complaints[0].latitude, complaints[0].longitude] : [12.9716, 77.5946];

  if (loading) return <DashboardLayout title="Officer Dashboard"><Spinner /></DashboardLayout>;

  return (
    <DashboardLayout title="Officer Dashboard">
      <div className="page-header">
        <h1>🦺 Officer Dashboard</h1>
        <span className="text-muted text-small">Zone: {user?.zone || 'All Zones'}</span>
      </div>

      <div className="stats-grid">
        {[
          { label: 'Assigned', value: stats?.assigned || 0, icon: '📋', cls: 'blue' },
          { label: 'In Progress', value: stats?.inProgress || 0, icon: '🔄', cls: 'yellow' },
          { label: 'Completed', value: stats?.completed || 0, icon: '✅', cls: 'green' },
          { label: 'High Priority', value: stats?.highPriority || 0, icon: '🔴', cls: 'red' },
        ].map(s => (
          <div key={s.label} className="stat-card">
            <div className={`stat-icon ${s.cls}`}>{s.icon}</div>
            <div><div className="stat-value">{s.value}</div><div className="stat-label">{s.label}</div></div>
          </div>
        ))}
      </div>

      <div className="grid-2" style={{ marginBottom: 20 }}>
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">📋 Active Assignments</h3>
            <Link to="/officer/complaints" className="btn btn-secondary btn-sm">View All</Link>
          </div>
          {complaints.filter(c => c.status !== 'RESOLVED').length === 0 ? (
            <EmptyState icon="🎉" title="No active tasks" subtitle="All tasks completed!" />
          ) : (
            complaints.filter(c => c.status !== 'RESOLVED').slice(0, 5).map(c => (
              <div key={c._id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
                <div>
                  <p style={{ fontWeight: 600, fontSize: '0.9rem' }}>{categoryIcon(c.category)} {c.title}</p>
                  <p className="text-muted text-small">{c.complaintId} · {c.zone}</p>
                </div>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <PriorityBadge priority={c.priority} />
                  <StatusBadge status={c.status} />
                  <Link to={`/officer/complaints/${c._id}`} className="btn btn-secondary btn-sm">→</Link>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">🔔 Sensor Alerts</h3>
            <Link to="/officer/sensors" className="btn btn-secondary btn-sm">View All</Link>
          </div>
          {alerts.length === 0 ? (
            <EmptyState icon="✅" title="No active alerts" subtitle="All sensors are nominal" />
          ) : (
            alerts.slice(0, 5).map(a => (
              <div key={a._id} style={{ padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <p style={{ fontSize: '0.85rem', fontWeight: 500 }}>{a.sensorId}</p>
                  <span className={`badge badge-${a.severity.toLowerCase()}`}>{a.severity}</span>
                </div>
                <p className="text-small text-muted">{a.message}</p>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="card">
        <h3 className="card-title" style={{ marginBottom: 12 }}>🗺️ Assigned Complaint Locations</h3>
        <div style={{ height: 350, borderRadius: 12, overflow: 'hidden' }}>
          <MapContainer center={center} zoom={13} style={{ height: '100%', width: '100%' }}>
            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="&copy; OpenStreetMap" />
            {complaints.map(c => (
              <Marker key={c._id} position={[c.latitude, c.longitude]}>
                <Popup>
                  <strong>{c.complaintId}</strong><br />{c.category}<br />
                  <StatusBadge status={c.status} />
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        </div>
      </div>
    </DashboardLayout>
  );
}
