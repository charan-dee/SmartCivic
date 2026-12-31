import { useEffect, useState } from 'react';
import DashboardLayout from '../../layouts/DashboardLayout';
import { sensorService, adminService } from '../../services';
import { Spinner, EmptyState, SeverityBadge, timeAgo } from '../../components/ui';
import toast from 'react-hot-toast';

export default function AdminAlerts() {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterSeverity, setFilterSeverity] = useState('');
  const [filterAck, setFilterAck] = useState('false'); // default unacknowledged
  const [filterZone, setFilterZone] = useState('');

  const fetchAlerts = async () => {
    try {
      setLoading(true);
      const params = {};
      if (filterSeverity) params.severity = filterSeverity;
      if (filterAck !== '') params.acknowledged = filterAck;
      if (filterZone) params.zone = filterZone;

      const res = await sensorService.getAlerts(params);
      if (res.data?.alerts) setAlerts(res.data.alerts);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load sensor alerts');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAlerts();
  }, [filterSeverity, filterAck, filterZone]);

  const handleAcknowledge = async (id) => {
    try {
      await adminService.acknowledgeAlert(id);
      toast.success('Alert marked as acknowledged');
      fetchAlerts();
    } catch (err) {
      console.error(err);
      toast.error('Failed to acknowledge alert');
    }
  };

  return (
    <DashboardLayout title="IoT Sensor Alerts">
      <div className="page-header" style={{ marginBottom: 20 }}>
        <h2 style={{ fontSize: '1.4rem', fontWeight: 600 }}>System Incidents & Alerts</h2>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>
          Real-time alerts triggered by threshold violations and anomaly detection algorithms
        </p>
      </div>

      {/* Filters */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <select
            className="form-control"
            value={filterAck}
            onChange={(e) => setFilterAck(e.target.value)}
            style={{ width: '180px' }}
          >
            <option value="">All Statuses</option>
            <option value="false">Unacknowledged Only</option>
            <option value="true">Acknowledged</option>
          </select>

          <select
            className="form-control"
            value={filterSeverity}
            onChange={(e) => setFilterSeverity(e.target.value)}
            style={{ width: '160px' }}
          >
            <option value="">All Severities</option>
            <option value="CRITICAL">Critical</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </select>

          <select
            className="form-control"
            value={filterZone}
            onChange={(e) => setFilterZone(e.target.value)}
            style={{ width: '160px' }}
          >
            <option value="">All Zones</option>
            <option value="North Zone">North Zone</option>
            <option value="South Zone">South Zone</option>
            <option value="East Zone">East Zone</option>
            <option value="West Zone">West Zone</option>
            <option value="Central Zone">Central Zone</option>
          </select>

          <button className="btn btn-secondary" onClick={fetchAlerts} style={{ marginLeft: 'auto' }}>
            🔄 Refresh
          </button>
        </div>
      </div>

      {/* Alerts List */}
      {loading ? (
        <Spinner />
      ) : alerts.length === 0 ? (
        <EmptyState icon="🔔" title="No alerts matching criteria" subtitle="The sensor network is operating smoothly" />
      ) : (
        <div className="card" style={{ overflowX: 'auto' }}>
          <table className="table">
            <thead>
              <tr>
                <th>Severity</th>
                <th>Sensor / Device</th>
                <th>Zone</th>
                <th>Incident Details</th>
                <th>Trigger Value</th>
                <th>Time</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {alerts.map((a) => (
                <tr key={a._id} style={{ background: !a.acknowledged ? 'rgba(239, 68, 68, 0.05)' : undefined }}>
                  <td>
                    <SeverityBadge severity={a.severity} />
                  </td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{a.sensorId}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{a.sensorType}</div>
                  </td>
                  <td>{a.zone}</td>
                  <td>
                    <div style={{ fontWeight: 500 }}>{a.message}</div>
                    {a.reading && (
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        Sensor Reading: {JSON.stringify(a.reading)}
                      </div>
                    )}
                  </td>
                  <td style={{ fontWeight: 600, color: 'var(--danger)' }}>
                    {a.value !== undefined ? String(a.value) : 'Anomaly'}
                  </td>
                  <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    {timeAgo(a.createdAt)}
                  </td>
                  <td>
                    <span className={`badge ${a.acknowledged ? 'badge-resolved' : 'badge-rejected'}`}>
                      {a.acknowledged ? 'Acknowledged' : 'Pending'}
                    </span>
                  </td>
                  <td>
                    {!a.acknowledged ? (
                      <button
                        className="btn btn-primary btn-sm"
                        onClick={() => handleAcknowledge(a._id)}
                      >
                        Acknowledge
                      </button>
                    ) : (
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Resolved</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </DashboardLayout>
  );
}
