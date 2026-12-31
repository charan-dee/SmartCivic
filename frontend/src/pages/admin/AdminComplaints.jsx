import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import DashboardLayout from '../../layouts/DashboardLayout';
import { complaintService, adminService } from '../../services';
import { StatusBadge, PriorityBadge, Spinner, EmptyState, Modal, formatDate, categoryIcon } from '../../components/ui';
import toast from 'react-hot-toast';

const statuses = ['', 'SUBMITTED', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'REJECTED'];
const categories = ['', 'Street Light', 'Garbage / Waste', 'Water Leakage / Water Supply', 'Road / Pothole', 'Other'];
const priorities = ['', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
const zones = ['', 'Zone A', 'Zone B', 'Zone C', 'Zone D', 'Zone E'];

export default function AdminComplaints() {
  const [complaints, setComplaints] = useState([]);
  const [officers, setOfficers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ status: '', category: '', zone: '', priority: '' });
  const [assignModal, setAssignModal] = useState(null);
  const [selectedOfficer, setSelectedOfficer] = useState('');
  const [assigning, setAssigning] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const params = {};
      if (filters.status) params.status = filters.status;
      if (filters.category) params.category = filters.category;
      if (filters.zone) params.zone = filters.zone;
      if (filters.priority) params.priority = filters.priority;
      const [cRes, oRes] = await Promise.all([
        complaintService.getAll(params),
        adminService.getUsers({ role: 'officer', active: true }),
      ]);
      setComplaints(cRes.data.complaints);
      setOfficers(oRes.data.users);
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [filters]);

  const handleAssign = async () => {
    if (!selectedOfficer) { toast.error('Select an officer'); return; }
    setAssigning(true);
    try {
      const action = assignModal.complaint.assignedOfficerId ? adminService.reassignComplaint : adminService.assignComplaint;
      await action(assignModal.complaint._id, { officerId: selectedOfficer });
      toast.success('Complaint assigned!');
      setAssignModal(null);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Assignment failed');
    } finally { setAssigning(false); }
  };

  return (
    <DashboardLayout title="Complaints Management">
      <div className="page-header">
        <h1>📋 All Complaints</h1>
        <p className="text-muted">{complaints.length} result(s)</p>
      </div>

      <div className="filter-bar">
        {[{ value: filters.status, key: 'status', opts: statuses, label: 'All Statuses' },
          { value: filters.category, key: 'category', opts: categories, label: 'All Categories' },
          { value: filters.zone, key: 'zone', opts: zones, label: 'All Zones' },
          { value: filters.priority, key: 'priority', opts: priorities, label: 'All Priorities' },
        ].map(({ value, key, opts, label }) => (
          <select key={key} className="form-select" value={value}
            onChange={e => setFilters(p => ({ ...p, [key]: e.target.value }))}>
            {opts.map(o => <option key={o} value={o}>{o || label}</option>)}
          </select>
        ))}
        <button className="btn btn-secondary btn-sm" onClick={() => setFilters({ status: '', category: '', zone: '', priority: '' })}>
          Clear
        </button>
      </div>

      {loading ? <Spinner /> : complaints.length === 0 ? (
        <div className="card"><EmptyState icon="📭" title="No complaints found" /></div>
      ) : (
        <div className="table-wrapper">
          <table>
            <thead>
              <tr><th>ID</th><th>Issue</th><th>Citizen</th><th>Zone</th><th>Priority</th><th>Status</th><th>Officer</th><th>Date</th><th></th></tr>
            </thead>
            <tbody>
              {complaints.map(c => (
                <tr key={c._id}>
                  <td style={{ fontWeight: 600, color: 'var(--primary)' }}>{c.complaintId}</td>
                  <td>
                    <p style={{ fontWeight: 500 }}>{categoryIcon(c.category)} {c.title}</p>
                    <p className="text-muted text-small">{c.category}</p>
                  </td>
                  <td className="text-small">{c.citizenId?.name}</td>
                  <td className="text-small">{c.zone}</td>
                  <td><PriorityBadge priority={c.priority} /></td>
                  <td><StatusBadge status={c.status} /></td>
                  <td className="text-small">{c.assignedOfficerId?.name || <span className="text-muted">Unassigned</span>}</td>
                  <td className="text-small text-muted">{formatDate(c.createdAt)}</td>
                  <td>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <Link to={`/admin/complaints/${c._id}`} className="btn btn-secondary btn-sm">View</Link>
                      <button className="btn btn-primary btn-sm" onClick={() => { setAssignModal({ complaint: c }); setSelectedOfficer(c.assignedOfficerId?._id || ''); }}>
                        {c.assignedOfficerId ? 'Reassign' : 'Assign'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={!!assignModal} onClose={() => setAssignModal(null)} title="Assign Complaint to Officer">
        {assignModal && (
          <div>
            <p style={{ marginBottom: 16, color: 'var(--text-muted)' }}>
              <strong>{assignModal.complaint.complaintId}</strong>: {assignModal.complaint.title}
            </p>
            <div className="form-group">
              <label className="form-label">Select Field Officer</label>
              <select className="form-select" value={selectedOfficer} onChange={e => setSelectedOfficer(e.target.value)}>
                <option value="">— Select officer —</option>
                {officers.map(o => (
                  <option key={o._id} value={o._id}>{o.name} ({o.zone || 'No zone'})</option>
                ))}
              </select>
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 16 }}>
              <button className="btn btn-secondary" onClick={() => setAssignModal(null)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleAssign} disabled={assigning}>
                {assigning ? 'Assigning...' : 'Assign'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
}
