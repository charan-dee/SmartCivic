import { useEffect, useState } from 'react';
import DashboardLayout from '../../layouts/DashboardLayout';
import { sensorService } from '../../services';
import { Spinner, EmptyState, Modal, sensorIcon } from '../../components/ui';
import toast from 'react-hot-toast';

export default function AdminSensors() {
  const [sensors, setSensors] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState('');
  const [filterZone, setFilterZone] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [selectedSensor, setSelectedSensor] = useState(null);
  const [thresholdModal, setThresholdModal] = useState(false);
  const [thresholdValues, setThresholdValues] = useState({ warning: 0, critical: 0 });

  const fetchData = async () => {
    try {
      setLoading(true);
      const [sensorsRes, statsRes] = await Promise.all([
        sensorService.getAll({
          type: filterType || undefined,
          zone: filterZone || undefined,
          status: filterStatus || undefined,
        }),
        sensorService.getStats(),
      ]);

      if (sensorsRes.data?.sensors) setSensors(sensorsRes.data.sensors);
      if (statsRes.data?.stats) setStats(statsRes.data.stats);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load sensors');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [filterType, filterZone, filterStatus]);

  const openThreshold = (sensor) => {
    setSelectedSensor(sensor);
    setThresholdValues({
      warning: sensor.thresholdConfig?.warning || 70,
      critical: sensor.thresholdConfig?.critical || 90,
    });
    setThresholdModal(true);
  };

  const handleUpdateThreshold = async (e) => {
    e.preventDefault();
    if (!selectedSensor) return;
    try {
      await sensorService.updateThreshold(selectedSensor.sensorId, thresholdValues);
      toast.success('Threshold configuration updated!');
      setThresholdModal(false);
      fetchData();
    } catch (err) {
      console.error(err);
      toast.error('Failed to update threshold');
    }
  };

  const getStatusBadge = (status) => {
    const s = (status || 'ONLINE').toUpperCase();
    if (s === 'CRITICAL') return <span className="badge badge-rejected">Critical</span>;
    if (s === 'WARNING') return <span className="badge badge-submitted">Warning</span>;
    if (s === 'OFFLINE') return <span className="badge" style={{ background: '#475569', color: '#fff' }}>Offline</span>;
    return <span className="badge badge-resolved">Online</span>;
  };

  return (
    <DashboardLayout title="IoT Sensor Infrastructure">
      {/* KPI Stats */}
      {stats && (
        <div className="stats-grid" style={{ marginBottom: 20 }}>
          <div className="stat-card">
            <div className="stat-icon stat-icon-primary">📡</div>
            <div className="stat-value">{stats.total}</div>
            <div className="stat-label">Total IoT Nodes</div>
          </div>
          <div className="stat-card">
            <div className="stat-icon stat-icon-success">🟢</div>
            <div className="stat-value" style={{ color: 'var(--success)' }}>{stats.online}</div>
            <div className="stat-label">Online & Healthy</div>
          </div>
          <div className="stat-card">
            <div className="stat-icon stat-icon-warning">⚠️</div>
            <div className="stat-value" style={{ color: 'var(--warning)' }}>{stats.warning}</div>
            <div className="stat-label">Warning Status</div>
          </div>
          <div className="stat-card">
            <div className="stat-icon stat-icon-danger">🚨</div>
            <div className="stat-value" style={{ color: 'var(--danger)' }}>{stats.critical}</div>
            <div className="stat-label">Critical Alerts</div>
          </div>
        </div>
      )}

      {/* Filter Controls */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <select
            className="form-control"
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            style={{ width: '180px' }}
          >
            <option value="">All Sensor Types</option>
            <option value="STREET_LIGHT">Street Lights</option>
            <option value="WASTE_BIN">Smart Waste Bins</option>
            <option value="WATER_PIPE">Water Flow/Pressure</option>
            <option value="ROAD_CONDITION">Road Vibration</option>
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

          <select
            className="form-control"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            style={{ width: '160px' }}
          >
            <option value="">All Statuses</option>
            <option value="ONLINE">Online</option>
            <option value="WARNING">Warning</option>
            <option value="CRITICAL">Critical</option>
            <option value="OFFLINE">Offline</option>
          </select>

          <button className="btn btn-secondary" onClick={fetchData} style={{ marginLeft: 'auto' }}>
            🔄 Refresh
          </button>
        </div>
      </div>

      {/* Sensors List Table */}
      {loading ? (
        <Spinner />
      ) : sensors.length === 0 ? (
        <EmptyState icon="📡" title="No sensors found" subtitle="Try changing your filters" />
      ) : (
        <div className="card" style={{ overflowX: 'auto' }}>
          <table className="table">
            <thead>
              <tr>
                <th>ID / Name</th>
                <th>Type</th>
                <th>Zone / Location</th>
                <th>Latest Telemetry</th>
                <th>Thresholds</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {sensors.map((s) => (
                <tr key={s._id}>
                  <td>
                    <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span>{sensorIcon(s.type)}</span>
                      <span>{s.sensorId}</span>
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{s.name}</div>
                  </td>
                  <td>
                    <span style={{ fontSize: '0.85rem' }}>{s.type?.replace('_', ' ')}</span>
                  </td>
                  <td>
                    <div>{s.zone}</div>
                    {s.location?.coordinates && (
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        {s.location.coordinates[1].toFixed(4)}, {s.location.coordinates[0].toFixed(4)}
                      </div>
                    )}
                  </td>
                  <td>
                    {s.lastReading ? (
                      <div style={{ fontSize: '0.85rem' }}>
                        <div><strong>Value:</strong> {JSON.stringify(s.lastReading.value ?? s.lastReading.data ?? '—')}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                          {new Date(s.lastReading.timestamp || s.updatedAt).toLocaleTimeString()}
                        </div>
                      </div>
                    ) : (
                      <span style={{ color: 'var(--text-muted)' }}>No data</span>
                    )}
                  </td>
                  <td>
                    <div style={{ fontSize: '0.75rem' }}>
                      <span style={{ color: 'var(--warning)' }}>Warn: {s.thresholdConfig?.warning ?? 'N/A'}</span>
                      <br />
                      <span style={{ color: 'var(--danger)' }}>Crit: {s.thresholdConfig?.critical ?? 'N/A'}</span>
                    </div>
                  </td>
                  <td>{getStatusBadge(s.status)}</td>
                  <td>
                    <button className="btn btn-secondary btn-sm" onClick={() => openThreshold(s)}>
                      Configure
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Threshold Modal */}
      <Modal
        open={thresholdModal}
        onClose={() => setThresholdModal(false)}
        title={`Configure Thresholds: ${selectedSensor?.sensorId}`}
      >
        <form onSubmit={handleUpdateThreshold}>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginBottom: 16 }}>
            Set the automatic alert thresholds for this IoT telemetry node. Exceeding these limits triggers real-time alerts.
          </p>

          <div className="form-group">
            <label className="form-label">Warning Threshold</label>
            <input
              type="number"
              className="form-control"
              required
              value={thresholdValues.warning}
              onChange={(e) => setThresholdValues({ ...thresholdValues, warning: Number(e.target.value) })}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Critical Threshold</label>
            <input
              type="number"
              className="form-control"
              required
              value={thresholdValues.critical}
              onChange={(e) => setThresholdValues({ ...thresholdValues, critical: Number(e.target.value) })}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 20 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setThresholdModal(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Save Thresholds
            </button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
