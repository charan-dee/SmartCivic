import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import DashboardLayout from '../../layouts/DashboardLayout';
import { analyticsService, aiService } from '../../services';
import { StatusBadge, PriorityBadge, Spinner, HealthRing, formatDate, categoryIcon, sensorIcon } from '../../components/ui';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import { useSocket } from '../../hooks/useSocket';
import toast from 'react-hot-toast';

const COLORS = ['#3b82f6','#10b981','#f59e0b','#ef4444','#8b5cf6','#06b6d4'];

export default function AdminDashboard() {
  const [overview, setOverview] = useState(null);
  const [recommendations, setRecommendations] = useState([]);
  const [loading, setLoading] = useState(true);
  const { lastAlert, lastComplaintUpdate, connected } = useSocket(['admin']);

  useEffect(() => {
    const load = async () => {
      try {
        const [overviewRes, recRes] = await Promise.all([
          analyticsService.getOverview(),
          aiService.getRecommendations(),
        ]);
        setOverview(overviewRes.data.overview);
        setRecommendations(recRes.data.recommendations || []);
      } catch (e) { console.error(e); }
      finally { setLoading(false); }
    };
    load();
  }, []);

  useEffect(() => {
    if (lastAlert) toast.error(`🚨 Sensor Alert: ${lastAlert.message}`);
    if (lastComplaintUpdate) toast.info('📋 New complaint submitted');
  }, [lastAlert, lastComplaintUpdate]);

  if (loading) return <DashboardLayout title="Admin Dashboard"><Spinner /></DashboardLayout>;
  if (!overview) return null;

  const byCategoryData = overview.byCategory.map(d => ({ name: d._id, value: d.count }));
  const byZoneData = overview.byZone.map(d => ({ name: d._id, value: d.count }));
  const byStatusData = overview.byStatus.map(d => ({ name: d._id, value: d.count }));

  return (
    <DashboardLayout title="Admin Dashboard">
      <div className="page-header">
        <h1>🏛️ Admin Dashboard</h1>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ width: 8, height: 8, borderRadius: '50%', background: connected ? 'var(--success)' : 'var(--danger)', display: 'inline-block' }} />
          <span className="text-small text-muted">{connected ? 'Live' : 'Offline'}</span>
        </div>
      </div>

      {/* Complaint Stats */}
      <div className="stats-grid">
        {[
          { label: 'Total Complaints', value: overview.totalComplaints, icon: '📋', cls: 'blue' },
          { label: 'Pending', value: overview.submitted, icon: '⏳', cls: 'yellow' },
          { label: 'In Progress', value: overview.inProgress, icon: '🔄', cls: 'cyan' },
          { label: 'Resolved', value: overview.resolved, icon: '✅', cls: 'green' },
          { label: 'Critical Issues', value: overview.critical, icon: '🔴', cls: 'red' },
          { label: 'Active Sensors', value: overview.activeSensors, icon: '📡', cls: 'purple' },
          { label: 'Sensor Alerts', value: overview.sensorAlerts, icon: '🔔', cls: 'red' },
          { label: 'Total Users', value: overview.totalUsers, icon: '👥', cls: 'blue' },
        ].map(s => (
          <div key={s.label} className="stat-card">
            <div className={`stat-icon ${s.cls}`}>{s.icon}</div>
            <div><div className="stat-value">{s.value}</div><div className="stat-label">{s.label}</div></div>
          </div>
        ))}
      </div>

      {/* KPI + Health Score Row */}
      <div className="grid-3" style={{ marginBottom: 20 }}>
        <div className="card" style={{ textAlign: 'center' }}>
          <h3 className="card-title" style={{ marginBottom: 16 }}>Infrastructure Health</h3>
          <HealthRing score={overview.healthScore} />
          <p className="text-muted text-small" style={{ marginTop: 12 }}>
            Based on sensor status, alerts & unresolved complaints
          </p>
        </div>
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 16 }}>📈 KPI Metrics</h3>
          {[
            ['Resolution Rate', `${overview.resolutionRate}%`],
            ['Avg Response Time', `${overview.avgResponseTime}h`],
            ['Avg Resolution Time', `${overview.avgResolutionTime}h`],
            ['Total Citizens', overview.totalCitizens],
            ['Total Officers', overview.totalOfficers],
          ].map(([k, v]) => (
            <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid var(--border)', fontSize: '0.875rem' }}>
              <span className="text-muted">{k}</span>
              <strong>{v}</strong>
            </div>
          ))}
        </div>
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 12 }}>🤖 AI Recommendations</h3>
          {recommendations.length === 0 ? (
            <p className="text-muted text-small">No recommendations right now.</p>
          ) : (
            recommendations.slice(0, 3).map((r, i) => (
              <div key={i} style={{ padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span style={{ fontWeight: 600, fontSize: '0.8rem' }}>{r.sensorId}</span>
                  <span className={`badge badge-${r.severity?.toLowerCase()}`}>{r.severity}</span>
                </div>
                <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>{r.message}</p>
              </div>
            ))
          )}
          {recommendations.length > 0 && (
            <p style={{ fontSize: '0.7rem', color: 'var(--text-dim)', marginTop: 8 }}>
              ⚠️ AI-assisted — not guaranteed predictions
            </p>
          )}
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid-2" style={{ marginBottom: 20 }}>
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 16 }}>Complaints by Category</h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={byCategoryData} layout="vertical">
              <XAxis type="number" tick={{ fill: '#94a3b8', fontSize: 11 }} />
              <YAxis type="category" dataKey="name" width={140} tick={{ fill: '#94a3b8', fontSize: 10 }} />
              <Tooltip contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8 }} />
              <Bar dataKey="value" fill="#3b82f6" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 16 }}>Complaints by Zone</h3>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={byZoneData} cx="50%" cy="50%" outerRadius={85} dataKey="value" label={({ name, value }) => `${name}: ${value}`}>
                {byZoneData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Pie>
              <Tooltip contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8 }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Recent Complaints + Alerts */}
      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Recent Complaints</h3>
            <Link to="/admin/complaints" className="btn btn-secondary btn-sm">View All</Link>
          </div>
          {overview.recentComplaints.slice(0, 5).map(c => (
            <div key={c._id} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border)', alignItems: 'center' }}>
              <div>
                <p style={{ fontWeight: 500, fontSize: '0.875rem' }}>{categoryIcon(c.category)} {c.title}</p>
                <p className="text-muted text-small">{c.complaintId} · {c.citizenId?.name}</p>
              </div>
              <div style={{ display: 'flex', gap: 4 }}>
                <PriorityBadge priority={c.priority} />
                <StatusBadge status={c.status} />
              </div>
            </div>
          ))}
        </div>
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Recent Alerts</h3>
            <Link to="/admin/alerts" className="btn btn-secondary btn-sm">View All</Link>
          </div>
          {overview.recentAlerts.length === 0 ? (
            <p className="text-muted text-small">No active alerts</p>
          ) : overview.recentAlerts.map(a => (
            <div key={a._id} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border)', alignItems: 'center' }}>
              <div>
                <p style={{ fontWeight: 500, fontSize: '0.875rem' }}>{sensorIcon(a.sensorType)} {a.sensorId}</p>
                <p className="text-muted text-small">{a.message}</p>
              </div>
              <span className={`badge badge-${a.severity.toLowerCase()}`}>{a.severity}</span>
            </div>
          ))}
        </div>
      </div>
    </DashboardLayout>
  );
}
