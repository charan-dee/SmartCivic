import { useEffect, useState } from 'react';
import DashboardLayout from '../../layouts/DashboardLayout';
import { adminService } from '../../services';
import { Spinner, Modal, EmptyState } from '../../components/ui';
import toast from 'react-hot-toast';

export default function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterRole, setFilterRole] = useState('');
  const [search, setSearch] = useState('');
  const [showAddOfficer, setShowAddOfficer] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [showEditModal, setShowEditModal] = useState(false);

  // New Officer form
  const [officerForm, setOfficerForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    zone: 'North Zone',
  });
  const [creating, setCreating] = useState(false);

  // Edit user form
  const [editForm, setEditForm] = useState({
    role: '',
    zone: '',
    active: true,
  });

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const params = {};
      if (filterRole) params.role = filterRole;
      if (search) params.search = search;
      const res = await adminService.getUsers(params);
      if (res.data?.users) {
        setUsers(res.data.users);
      }
    } catch (err) {
      console.error(err);
      toast.error('Failed to load users');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [filterRole]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchUsers();
  };

  const handleCreateOfficer = async (e) => {
    e.preventDefault();
    try {
      setCreating(true);
      await adminService.createOfficer(officerForm);
      toast.success('Field Officer registered successfully!');
      setShowAddOfficer(false);
      setOfficerForm({ name: '', email: '', password: '', phone: '', zone: 'North Zone' });
      fetchUsers();
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || 'Failed to create officer');
    } finally {
      setCreating(false);
    }
  };

  const openEdit = (user) => {
    setSelectedUser(user);
    setEditForm({
      role: user.role,
      zone: user.zone || 'North Zone',
      active: user.active !== false,
    });
    setShowEditModal(true);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!selectedUser) return;
    try {
      await adminService.updateUser(selectedUser._id, editForm);
      toast.success('User updated successfully');
      setShowEditModal(false);
      fetchUsers();
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || 'Failed to update user');
    }
  };

  return (
    <DashboardLayout title="User & Officer Management">
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <h2 style={{ fontSize: '1.4rem', fontWeight: 600 }}>System Users</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>
            Manage citizens, field officers, and system administrators
          </p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowAddOfficer(true)}>
          ➕ Add Field Officer
        </button>
      </div>

      {/* Filter Bar */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: 8, flex: '1 1 250px' }}>
            <input
              type="text"
              className="form-control"
              placeholder="Search by name or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <button type="submit" className="btn btn-secondary">Search</button>
          </form>

          <div style={{ display: 'flex', gap: 8 }}>
            <select
              className="form-control"
              value={filterRole}
              onChange={(e) => setFilterRole(e.target.value)}
              style={{ width: '160px' }}
            >
              <option value="">All Roles</option>
              <option value="citizen">Citizens</option>
              <option value="officer">Field Officers</option>
              <option value="admin">Administrators</option>
            </select>
          </div>
        </div>
      </div>

      {/* Users Table */}
      {loading ? (
        <Spinner />
      ) : users.length === 0 ? (
        <EmptyState icon="👥" title="No users found" subtitle="Try adjusting your filters or search" />
      ) : (
        <div className="card" style={{ overflowX: 'auto' }}>
          <table className="table">
            <thead>
              <tr>
                <th>User</th>
                <th>Role</th>
                <th>Zone</th>
                <th>Contact</th>
                <th>Status</th>
                <th>Joined</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u._id}>
                  <td>
                    <div style={{ fontWeight: 600 }}>{u.name}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{u.email}</div>
                  </td>
                  <td>
                    <span className={`badge ${
                      u.role === 'admin' ? 'badge-rejected' : u.role === 'officer' ? 'badge-assigned' : 'badge-submitted'
                    }`}>
                      {u.role.toUpperCase()}
                    </span>
                  </td>
                  <td>{u.zone || '—'}</td>
                  <td>{u.phone || '—'}</td>
                  <td>
                    <span className={`badge ${u.active !== false ? 'badge-resolved' : 'badge-rejected'}`}>
                      {u.active !== false ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    {new Date(u.createdAt).toLocaleDateString()}
                  </td>
                  <td>
                    <button className="btn btn-secondary btn-sm" onClick={() => openEdit(u)}>
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Add Officer Modal */}
      <Modal open={showAddOfficer} onClose={() => setShowAddOfficer(false)} title="Add Field Officer">
        <form onSubmit={handleCreateOfficer}>
          <div className="form-group">
            <label className="form-label">Full Name</label>
            <input
              type="text"
              className="form-control"
              required
              value={officerForm.name}
              onChange={(e) => setOfficerForm({ ...officerForm, name: e.target.value })}
              placeholder="e.g. Officer John Doe"
            />
          </div>
          <div className="form-group">
            <label className="form-label">Email</label>
            <input
              type="email"
              className="form-control"
              required
              value={officerForm.email}
              onChange={(e) => setOfficerForm({ ...officerForm, email: e.target.value })}
              placeholder="officer@smartcivic.com"
            />
          </div>
          <div className="form-group">
            <label className="form-label">Temporary Password</label>
            <input
              type="password"
              className="form-control"
              required
              value={officerForm.password}
              onChange={(e) => setOfficerForm({ ...officerForm, password: e.target.value })}
              placeholder="At least 6 characters"
            />
          </div>
          <div className="form-group">
            <label className="form-label">Phone</label>
            <input
              type="tel"
              className="form-control"
              value={officerForm.phone}
              onChange={(e) => setOfficerForm({ ...officerForm, phone: e.target.value })}
              placeholder="+91 9876543210"
            />
          </div>
          <div className="form-group">
            <label className="form-label">Assigned Zone</label>
            <select
              className="form-control"
              value={officerForm.zone}
              onChange={(e) => setOfficerForm({ ...officerForm, zone: e.target.value })}
            >
              <option value="North Zone">North Zone</option>
              <option value="South Zone">South Zone</option>
              <option value="East Zone">East Zone</option>
              <option value="West Zone">West Zone</option>
              <option value="Central Zone">Central Zone</option>
            </select>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 20 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setShowAddOfficer(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={creating}>
              {creating ? 'Adding...' : 'Create Officer'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit User Modal */}
      <Modal open={showEditModal} onClose={() => setShowEditModal(false)} title={`Edit User: ${selectedUser?.name}`}>
        <form onSubmit={handleSaveEdit}>
          <div className="form-group">
            <label className="form-label">Role</label>
            <select
              className="form-control"
              value={editForm.role}
              onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}
            >
              <option value="citizen">Citizen</option>
              <option value="officer">Field Officer</option>
              <option value="admin">Administrator</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Assigned Zone</label>
            <select
              className="form-control"
              value={editForm.zone}
              onChange={(e) => setEditForm({ ...editForm, zone: e.target.value })}
            >
              <option value="North Zone">North Zone</option>
              <option value="South Zone">South Zone</option>
              <option value="East Zone">East Zone</option>
              <option value="West Zone">West Zone</option>
              <option value="Central Zone">Central Zone</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={editForm.active}
                onChange={(e) => setEditForm({ ...editForm, active: e.target.checked })}
              />
              Account Active
            </label>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 20 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setShowEditModal(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Save Changes
            </button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
