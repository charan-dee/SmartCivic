export const StatusBadge = ({ status }) => {
  const cls = `badge badge-${status?.toLowerCase().replace('_', '')}`;
  const labels = {
    SUBMITTED: 'Submitted', ASSIGNED: 'Assigned', IN_PROGRESS: 'In Progress',
    RESOLVED: 'Resolved', REJECTED: 'Rejected',
  };
  return <span className={cls}>{labels[status] || status}</span>;
};

export const PriorityBadge = ({ priority }) => {
  const cls = `badge badge-${priority?.toLowerCase()}`;
  return <span className={cls}>{priority}</span>;
};

export const SeverityBadge = ({ severity }) => {
  const cls = `badge badge-${severity?.toLowerCase()}`;
  return <span className={cls}>{severity}</span>;
};

export const Spinner = () => (
  <div className="loading-state">
    <div className="spinner" />
    <p style={{ marginTop: 12 }}>Loading...</p>
  </div>
);

export const EmptyState = ({ icon = '📋', title = 'No data found', subtitle = '' }) => (
  <div className="empty-state">
    <div className="empty-icon">{icon}</div>
    <div className="empty-text">{title}</div>
    {subtitle && <div className="empty-subtext">{subtitle}</div>}
  </div>
);

export const Modal = ({ open, onClose, title, children }) => {
  if (!open) return null;
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">{title}</h3>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        {children}
      </div>
    </div>
  );
};

export const HealthRing = ({ score }) => {
  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;
  const color = score >= 70 ? '#10b981' : score >= 40 ? '#f59e0b' : '#ef4444';

  return (
    <div className="health-score-ring">
      <svg width="120" height="120" viewBox="0 0 120 120">
        <circle cx="60" cy="60" r={radius} fill="none" stroke="#1e293b" strokeWidth="10" />
        <circle
          cx="60" cy="60" r={radius} fill="none"
          stroke={color} strokeWidth="10"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset 1s ease' }}
        />
      </svg>
      <div className="health-score-label">
        <div className="value" style={{ color }}>{score}</div>
        <div className="unit">/ 100</div>
      </div>
    </div>
  );
};

export const formatDate = (date) => {
  if (!date) return '—';
  return new Date(date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const timeAgo = (date) => {
  if (!date) return '—';
  const diff = Date.now() - new Date(date).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
};

export const categoryIcon = (cat) => {
  const icons = {
    'Street Light': '💡', 'Garbage / Waste': '🗑️',
    'Water Leakage / Water Supply': '💧', 'Road / Pothole': '🛣️', 'Other': '📌',
  };
  return icons[cat] || '📌';
};

export const sensorIcon = (type) => {
  const icons = { STREET_LIGHT: '💡', WASTE_BIN: '🗑️', WATER_PIPE: '💧', ROAD_CONDITION: '🛣️' };
  return icons[type] || '📡';
};
