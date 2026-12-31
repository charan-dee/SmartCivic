import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import DashboardLayout from '../../layouts/DashboardLayout';
import { officerService } from '../../services';
import { StatusBadge, PriorityBadge, Spinner, EmptyState, formatDate, categoryIcon } from '../../components/ui';

const statuses = ['', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED'];
const priorities = ['', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

export default function OfficerComplaints() {
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ status: '', priority: '', category: '' });

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const params = {};
        if (filters.status) params.status = filters.status;
        if (filters.priority) params.priority = filters.priority;
        const { data } = await officerService.getComplaints(params);
        setComplaints(data.complaints);
      } finally { setLoading(false); }
    };
    load();
  }, [filters]);

  return (
    <DashboardLayout title="Assigned Tasks">
      <div className="page-header">
        <h1>📋 Assigned Tasks</h1>
        <p className="text-muted">{complaints.length} complaint(s)</p>
      </div>

      <div className="filter-bar">
        <select className="form-select" value={filters.status} onChange={e => setFilters(p => ({ ...p, status: e.target.value }))}>
          {statuses.map(s => <option key={s} value={s}>{s || 'All Statuses'}</option>)}
        </select>
        <select className="form-select" value={filters.priority} onChange={e => setFilters(p => ({ ...p, priority: e.target.value }))}>
          {priorities.map(p => <option key={p} value={p}>{p || 'All Priorities'}</option>)}
        </select>
        <button className="btn btn-secondary btn-sm" onClick={() => setFilters({ status: '', priority: '', category: '' })}>
          Clear
        </button>
      </div>

      {loading ? <Spinner /> : complaints.length === 0 ? (
        <div className="card"><EmptyState icon="📭" title="No complaints found" /></div>
      ) : (
        <div className="table-wrapper">
          <table>
            <thead>
              <tr><th>ID</th><th>Issue</th><th>Category</th><th>Zone</th><th>Priority</th><th>Status</th><th>Reported</th><th></th></tr>
            </thead>
            <tbody>
              {complaints.map(c => (
                <tr key={c._id}>
                  <td style={{ fontWeight: 600, color: 'var(--primary)' }}>{c.complaintId}</td>
                  <td>
                    <p style={{ fontWeight: 500 }}>{c.title}</p>
                    <p className="text-muted text-small">{c.citizenId?.name}</p>
                  </td>
                  <td className="text-small">{categoryIcon(c.category)} {c.category}</td>
                  <td className="text-small">{c.zone}</td>
                  <td><PriorityBadge priority={c.priority} /></td>
                  <td><StatusBadge status={c.status} /></td>
                  <td className="text-small text-muted">{formatDate(c.createdAt)}</td>
                  <td><Link to={`/officer/complaints/${c._id}`} className="btn btn-primary btn-sm">Manage</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </DashboardLayout>
  );
}
