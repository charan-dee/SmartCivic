import { useEffect, useState } from 'react';
import DashboardLayout from '../../layouts/DashboardLayout';
import { officerService } from '../../services';
import { SeverityBadge, Spinner, EmptyState, formatDate } from '../../components/ui';
import { useSocket } from '../../hooks/useSocket';
import toast from 'react-hot-toast';

export default function OfficerSensors() {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const { lastAlert } = useSocket();

  useEffect(() => {
    officerService.getAlerts().then(({ data }) => setAlerts(data.alerts)).catch(console.error).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (lastAlert) { setAlerts(prev => [lastAlert, ...prev.slice(0, 49)]); toast.error(`🚨 ${lastAlert.message}`); }
  }, [lastAlert]);

  return (
    <DashboardLayout title="Sensor Alerts">
      <div className="page-header">
        <h1>📡 Sensor Alerts — My Zone</h1>
        <p className="text-muted">{alerts.filter(a => !a.acknowledged).length} unacknowledged</p>
      </div>
      {loading ? <Spinner /> : alerts.length === 0 ? (
        <div className="card"><EmptyState icon="✅" title="No active alerts" subtitle="All sensors in your zone are nominal" /></div>
      ) : (
        <div className="table-wrapper">
          <table>
            <thead><tr><th>Sensor</th><th>Zone</th><th>Type</th><th>Severity</th><th>Message</th><th>Time</th><th>Ack.</th></tr></thead>
            <tbody>
              {alerts.map(a => (
                <tr key={a._id}>
                  <td style={{ fontWeight: 600 }}>{a.sensorId}</td>
                  <td className="text-small">{a.zone}</td>
                  <td className="text-small text-muted">{a.sensorType}</td>
                  <td><SeverityBadge severity={a.severity} /></td>
                  <td style={{ maxWidth: 300, fontSize: '0.85rem' }}>{a.message}</td>
                  <td className="text-small text-muted">{formatDate(a.createdAt)}</td>
                  <td>{a.acknowledged ? <span className="badge badge-resolved">Ack</span> : <span className="badge badge-submitted">Pending</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </DashboardLayout>
  );
}
