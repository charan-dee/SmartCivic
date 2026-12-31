import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import DashboardLayout from '../../layouts/DashboardLayout';
import { complaintService } from '../../services';
import { StatusBadge, PriorityBadge, Spinner, EmptyState, formatDate, categoryIcon } from '../../components/ui';

const statuses = ['', 'SUBMITTED', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'REJECTED'];
const categories = ['', 'Street Light', 'Garbage / Waste', 'Water Leakage / Water Supply', 'Road / Pothole', 'Other'];

export default function CitizenComplaints() {
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ status: '', category: '' });

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const params = {};
        if (filters.status) params.status = filters.status;
        if (filters.category) params.category = filters.category;
        const { data } = await complaintService.getAll(params);
        setComplaints(data.complaints);
      } catch (e) { console.error(e); }
      finally { setLoading(false); }
    };
    load();
  }, [filters]);

  return (
    <DashboardLayout title="My Complaints">
      <div className="page-header">
        <h1>📋 My Complaints</h1>
        <Link to="/citizen/complaints/new" className="btn btn-primary">➕ New Complaint</Link>
      </div>

      <div className="filter-bar">
        <select className="form-select" value={filters.status}
          onChange={e => setFilters(p => ({ ...p, status: e.target.value }))}>
          {statuses.map(s => <option key={s} value={s}>{s || 'All Statuses'}</option>)}
        </select>
        <select className="form-select" value={filters.category}
          onChange={e => setFilters(p => ({ ...p, category: e.target.value }))}>
          {categories.map(c => <option key={c} value={c}>{c || 'All Categories'}</option>)}
        </select>
        <button className="btn btn-secondary btn-sm" onClick={() => setFilters({ status: '', category: '' })}>
          Clear Filters
        </button>
      </div>

      {loading ? <Spinner /> : complaints.length === 0 ? (
        <div className="card">
          <EmptyState icon="📭" title="No complaints found" subtitle="Try adjusting your filters or report a new issue" />
        </div>
      ) : (
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>ID</th><th>Title</th><th>Category</th><th>Zone</th>
                <th>Priority</th><th>Status</th><th>Date</th><th></th>
              </tr>
            </thead>
            <tbody>
              {complaints.map(c => (
                <tr key={c._id}>
                  <td style={{ fontWeight: 600, color: 'var(--primary)' }}>{c.complaintId}</td>
                  <td>{categoryIcon(c.category)} {c.title}</td>
                  <td className="text-small text-muted">{c.category}</td>
                  <td className="text-small">{c.zone}</td>
                  <td><PriorityBadge priority={c.priority} /></td>
                  <td><StatusBadge status={c.status} /></td>
                  <td className="text-small text-muted">{formatDate(c.createdAt)}</td>
                  <td>
                    <Link to={`/citizen/complaints/${c._id}`} className="btn btn-secondary btn-sm">
                      View
                    </Link>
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
