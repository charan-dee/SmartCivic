import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const NavItem = ({ to, icon, label }) => (
  <NavLink
    to={to}
    className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
  >
    <span className="nav-icon">{icon}</span>
    {label}
  </NavLink>
);

const citizenNav = [
  { to: '/citizen/dashboard', icon: '🏠', label: 'Dashboard' },
  { to: '/citizen/complaints', icon: '📋', label: 'My Complaints' },
  { to: '/citizen/complaints/new', icon: '➕', label: 'Report Issue' },
  { to: '/citizen/map', icon: '🗺️', label: 'City Map' },
  { to: '/citizen/profile', icon: '👤', label: 'Profile' },
];

const officerNav = [
  { to: '/officer/dashboard', icon: '🏠', label: 'Dashboard' },
  { to: '/officer/complaints', icon: '📋', label: 'Assigned Tasks' },
  { to: '/officer/sensors', icon: '📡', label: 'Sensor Alerts' },
  { to: '/officer/history', icon: '📂', label: 'History' },
];

const adminNav = [
  { to: '/admin/dashboard', icon: '🏠', label: 'Dashboard' },
  { to: '/admin/complaints', icon: '📋', label: 'Complaints' },
  { to: '/admin/users', icon: '👥', label: 'Users' },
  { to: '/admin/officers', icon: '🦺', label: 'Field Officers' },
  { to: '/admin/sensors', icon: '📡', label: 'Sensors' },
  { to: '/admin/alerts', icon: '🔔', label: 'Alerts' },
  { to: '/admin/analytics', icon: '📊', label: 'Analytics' },
  { to: '/admin/announcements', icon: '📢', label: 'Announcements' },
];

export default function Sidebar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const navItems = user?.role === 'citizen' ? citizenNav
    : user?.role === 'officer' ? officerNav
    : adminNav;

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <aside className="sidebar">
      <div className="sidebar-logo">
        <h2>⚡ SmartCivic</h2>
        <span>Smart City Platform</span>
      </div>

      <nav className="sidebar-nav">
        <div className="nav-section">
          {user?.role === 'citizen' ? 'Citizen Portal'
            : user?.role === 'officer' ? 'Officer Portal'
            : 'Admin Panel'}
        </div>
        {navItems.map(item => (
          <NavItem key={item.to} {...item} />
        ))}
      </nav>

      <div className="sidebar-user">
        <div className="sidebar-user-info">
          <strong>{user?.name}</strong>
          <span style={{ textTransform: 'capitalize' }}>{user?.role}</span>
          {user?.zone && <span style={{ display: 'block', color: 'var(--text-dim)', fontSize: '0.75rem' }}>{user?.zone}</span>}
        </div>
        <button className="btn btn-secondary btn-sm btn-block" onClick={handleLogout}>
          🚪 Logout
        </button>
      </div>
    </aside>
  );
}
