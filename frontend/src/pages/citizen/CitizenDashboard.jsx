import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import DashboardLayout from '../../layouts/DashboardLayout';
import { analyticsService, complaintService } from '../../services';
import { StatusBadge, PriorityBadge, Spinner, EmptyState, formatDate, categoryIcon } from '../../components/ui';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts';

const STATUS_COLORS = {
  SUBMITTED: '#64748b', ASSIGNED: '#3b82f6',
  IN_PROGRESS: '#f59e0b', RESOLVED: '#10b981', REJECTED: '#ef4444',
};

export default function CitizenDashboard() {
  const [stats, setStats] = useState(null);
  const [recent, setRecent] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [statsRes] = await Promise.all([analyticsService.getCitizenStats()]);
        setStats(statsRes.data.stats);
        setRecent(statsRes.data.recent || []);
      } catch (e) {
        console.error(e);
      } finally { setLoading(false); }
    };
    load();
  }, []);

  if (loading) return <DashboardLayout title="Citizen Dashboard"><Spinner /></DashboardLayout>;

  const pieData = stats ? [
    { name: 'Submitted', value: stats.submitted, color: STATUS_COLORS.SUBMITTED },
    { name: 'In Progress', value: stats.inProgress, color: STATUS_COLORS.IN_PROGRESS },
    { name: 'Resolved', value: stats.resolved, color: STATUS_COLORS.RESOLVED },
  ].filter(d => d.value > 0) : [];

  return (
    <DashboardLayout title="My Dashboard">
      <div className="page-header">
        <h1>Welcome back! 👋</h1>
        <Link to="/citizen/complaints/new" className="btn btn-primary">
          ➕ Report an Issue
        </Link>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon blue">📋</div>
          <div><div className="stat-value">{stats?.total || 0}</div><div className="stat-label">Total Complaints</div></div>
        </div>
        <div className="stat-card">
          <div className="stat-icon yellow">⏳</div>
          <div><div className="stat-value">{stats?.active || 0}</div><div className="stat-label">Active</div></div>
        </div>
        <div className="stat-card">
          <div className="stat-icon cyan">🔄</div>
          <div><div className="stat-value">{stats?.inProgress || 0}</div><div className="stat-label">In Progress</div></div>
        </div>
        <div className="stat-card">
          <div className="stat-icon green">✅</div>
          <div><div className="stat-value">{stats?.resolved || 0}</div><div className="stat-label">Resolved</div></div>
        </div>
      </div>

      <div className="grid-2" style={{ marginBottom: 24 }}>
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Complaint Status</h3>
          </div>
          {pieData.length > 0 ? (
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={pieData} cx="50%" cy="50%" outerRadius={75} dataKey="value" label={({ name, value }) => `${name}: ${value}`}>
                  {pieData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState icon="📊" title="No complaints yet" subtitle="Report your first issue!" />
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Quick Actions</h3>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <Link to="/citizen/complaints/new" className="btn btn-primary">➕ Report New Issue</Link>
            <Link to="/citizen/complaints" className="btn btn-secondary">📋 View All Complaints</Link>
            <Link to="/citizen/map" className="btn btn-secondary">🗺️ View City Map</Link>
            <Link to="/citizen/profile" className="btn btn-secondary">👤 Edit Profile</Link>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Recent Complaints</h3>
          <Link to="/citizen/complaints" className="btn btn-secondary btn-sm">View All</Link>
        </div>
        {recent.length === 0 ? (
          <EmptyState icon="📭" title="No complaints yet" subtitle="Submit your first complaint using 'Report an Issue'" />
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>ID</th><th>Title</th><th>Category</th><th>Priority</th><th>Status</th><th>Date</th>
                </tr>
              </thead>
              <tbody>
                {recent.map(c => (
                  <tr key={c._id}>
                    <td><Link to={`/citizen/complaints/${c._id}`} style={{ color: 'var(--primary)', fontWeight: 600 }}>{c.complaintId}</Link></td>
                    <td>{categoryIcon(c.category)} {c.title}</td>
                    <td><span className="text-muted text-small">{c.category}</span></td>
                    <td><PriorityBadge priority={c.priority} /></td>
                    <td><StatusBadge status={c.status} /></td>
                    <td className="text-small text-muted">{formatDate(c.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
