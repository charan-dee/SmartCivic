import { useEffect, useState } from 'react';
import DashboardLayout from '../../layouts/DashboardLayout';
import { analyticsService } from '../../services';
import { Spinner, HealthRing } from '../../components/ui';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from 'recharts';
import toast from 'react-hot-toast';

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4'];

export default function AdminAnalytics() {
  const [overview, setOverview] = useState(null);
  const [complaintTrends, setComplaintTrends] = useState([]);
  const [priorityDist, setPriorityDist] = useState([]);
  const [loading, setLoading] = useState(true);
  const [timeRange, setTimeRange] = useState('30');

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const [ovRes, compRes] = await Promise.all([
          analyticsService.getOverview(),
          analyticsService.getComplaintAnalytics({ days: timeRange }),
        ]);

        if (ovRes.data?.overview) setOverview(ovRes.data.overview);
        if (compRes.data?.timeSeries) {
          setComplaintTrends(compRes.data.timeSeries.map(item => ({
            date: item._id,
            complaints: item.count,
          })));
        }
        if (compRes.data?.byPriority) {
          setPriorityDist(compRes.data.byPriority.map(item => ({
            name: item._id,
            value: item.count,
          })));
        }
      } catch (err) {
        console.error(err);
        toast.error('Failed to load analytics data');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [timeRange]);

  if (loading) {
    return (
      <DashboardLayout title="City Analytics & Insights">
        <Spinner />
      </DashboardLayout>
    );
  }

  const categoryData = overview?.byCategory?.map(c => ({
    name: c._id || 'Other',
    count: c.count,
  })) || [];

  const zoneData = overview?.byZone?.map(z => ({
    name: z._id || 'Unknown',
    count: z.count,
  })) || [];

  const statusData = overview?.byStatus?.map(s => ({
    name: s._id?.replace('_', ' ') || 'Unknown',
    value: s.count,
  })) || [];

  return (
    <DashboardLayout title="City Analytics & Intelligence">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <h2 style={{ fontSize: '1.4rem', fontWeight: 600 }}>Urban Infrastructure Metrics</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>
            Comprehensive statistical analysis of civic complaints, resolution rates, and IoT performance
          </p>
        </div>

        <select
          className="form-control"
          value={timeRange}
          onChange={(e) => setTimeRange(e.target.value)}
          style={{ width: '150px' }}
        >
          <option value="7">Last 7 Days</option>
          <option value="14">Last 14 Days</option>
          <option value="30">Last 30 Days</option>
          <option value="90">Last 90 Days</option>
        </select>
      </div>

      {/* High-Level Overview KPIs */}
      {overview && (
        <div className="stats-grid" style={{ marginBottom: 24 }}>
          <div className="stat-card" style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <HealthRing score={overview.healthScore} />
            <div>
              <div style={{ fontSize: '1.2rem', fontWeight: 700 }}>City Health Score</div>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0 }}>
                Algorithmic rating based on IoT alarms & active incident backlogs
              </p>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-icon stat-icon-success">⚡</div>
            <div className="stat-value">{overview.resolutionRate}%</div>
            <div className="stat-label">Overall Resolution Rate</div>
          </div>

          <div className="stat-card">
            <div className="stat-icon stat-icon-primary">⏱️</div>
            <div className="stat-value">{overview.avgResponseTime}h</div>
            <div className="stat-label">Avg Officer Dispatch Time</div>
          </div>

          <div className="stat-card">
            <div className="stat-icon stat-icon-warning">🏁</div>
            <div className="stat-value">{overview.avgResolutionTime}h</div>
            <div className="stat-label">Avg Incident Resolution Time</div>
          </div>
        </div>
      )}

      {/* Charts Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(450px, 1fr))', gap: 20, marginBottom: 24 }}>
        {/* Daily Complaints Trend */}
        <div className="card">
          <h3 style={{ fontSize: '1.05rem', fontWeight: 600, marginBottom: 16 }}>
            📈 Complaints Trend (Last {timeRange} Days)
          </h3>
          <div style={{ width: '100%', height: 260 }}>
            <ResponsiveContainer>
              <LineChart data={complaintTrends}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} tickFormatter={(d) => d.slice(5)} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: 8 }} />
                <Line type="monotone" dataKey="complaints" stroke="#3b82f6" strokeWidth={3} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Complaints by Category */}
        <div className="card">
          <h3 style={{ fontSize: '1.05rem', fontWeight: 600, marginBottom: 16 }}>
            📊 Issues by Infrastructure Category
          </h3>
          <div style={{ width: '100%', height: 260 }}>
            <ResponsiveContainer>
              <BarChart data={categoryData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickFormatter={(n) => n.split(' ')[0]} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: 8 }} />
                <Bar dataKey="count" fill="#10b981" radius={[4, 4, 0, 0]}>
                  {categoryData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Zone-wise Breakdown */}
        <div className="card">
          <h3 style={{ fontSize: '1.05rem', fontWeight: 600, marginBottom: 16 }}>
            🏙️ Zone-wise Complaint Distribution
          </h3>
          <div style={{ width: '100%', height: 260 }}>
            <ResponsiveContainer>
              <BarChart data={zoneData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis type="number" stroke="#94a3b8" fontSize={11} />
                <YAxis dataKey="name" type="category" stroke="#94a3b8" fontSize={11} width={90} />
                <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: 8 }} />
                <Bar dataKey="count" fill="#8b5cf6" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Priority & Status Breakdown */}
        <div className="card">
          <h3 style={{ fontSize: '1.05rem', fontWeight: 600, marginBottom: 16 }}>
            🎯 Severity & Status Breakdown
          </h3>
          <div style={{ width: '100%', height: 260, display: 'flex', alignItems: 'center' }}>
            <ResponsiveContainer width="50%" height="100%">
              <PieChart>
                <Pie
                  data={priorityDist}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={35}
                  outerRadius={65}
                  paddingAngle={4}
                >
                  {priorityDist.map((_, index) => (
                    <Cell key={`p-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: 8 }} />
                <Legend verticalAlign="bottom" height={36} iconSize={8} wrapperStyle={{ fontSize: 10 }} />
              </PieChart>
            </ResponsiveContainer>

            <ResponsiveContainer width="50%" height="100%">
              <PieChart>
                <Pie
                  data={statusData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={35}
                  outerRadius={65}
                  paddingAngle={4}
                >
                  {statusData.map((_, index) => (
                    <Cell key={`s-${index}`} fill={COLORS[(index + 2) % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: 8 }} />
                <Legend verticalAlign="bottom" height={36} iconSize={8} wrapperStyle={{ fontSize: 10 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
