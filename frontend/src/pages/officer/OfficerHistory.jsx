import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import DashboardLayout from '../../layouts/DashboardLayout';
import { officerService } from '../../services';
import { StatusBadge, PriorityBadge, Spinner, EmptyState, formatDate, categoryIcon } from '../../components/ui';

export default function OfficerHistory() {
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    officerService.getComplaints({ status: 'RESOLVED' }).then(({ data }) => setComplaints(data.complaints)).catch(console.error).finally(() => setLoading(false));
  }, []);

  return (
    <DashboardLayout title="Completed History">
      <div className="page-header">
        <h1>📂 Completed Task History</h1>
        <p className="text-muted">{complaints.length} resolved complaint(s)</p>
      </div>
      {loading ? <Spinner /> : complaints.length === 0 ? (
        <div className="card"><EmptyState icon="📂" title="No completed tasks yet" /></div>
      ) : (
        <div className="table-wrapper">
          <table>
            <thead><tr><th>ID</th><th>Issue</th><th>Category</th><th>Priority</th><th>Status</th><th>Reported</th><th>Resolved</th><th></th></tr></thead>
            <tbody>
              {complaints.map(c => (
                <tr key={c._id}>
                  <td style={{ fontWeight: 600, color: 'var(--success)' }}>{c.complaintId}</td>
                  <td>{c.title}</td>
                  <td className="text-small">{categoryIcon(c.category)} {c.category}</td>
                  <td><PriorityBadge priority={c.priority} /></td>
                  <td><StatusBadge status={c.status} /></td>
                  <td className="text-small text-muted">{formatDate(c.createdAt)}</td>
                  <td className="text-small text-muted">{formatDate(c.resolvedAt)}</td>
                  <td><Link to={`/officer/complaints/${c._id}`} className="btn btn-secondary btn-sm">View</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </DashboardLayout>
  );
}
